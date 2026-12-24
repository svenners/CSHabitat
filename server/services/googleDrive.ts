import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { config } from '../config.ts';
import { getDb } from '../db.ts';
import { HttpError } from '../types.ts';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.readonly openid email';

const FOLDER_MIME = 'application/vnd.google-apps.folder';
const GOOGLE_DOC_EXPORTS = new Map<string, { exportMime: string; ext: string }>([
  ['application/vnd.google-apps.document', { exportMime: 'application/pdf', ext: '.pdf' }],
  ['application/vnd.google-apps.spreadsheet', { exportMime: 'application/pdf', ext: '.pdf' }],
  ['application/vnd.google-apps.presentation', { exportMime: 'application/pdf', ext: '.pdf' }],
]);

const ALLOWED_MIMES = new Map<string, string>([
  ['application/pdf', '.pdf'],
  ['image/png', '.png'],
  ['image/jpeg', '.jpg'],
  ['image/webp', '.webp'],
  ['text/csv', '.csv'],
  ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '.xlsx'],
  ['application/vnd.ms-excel', '.xls'],
]);

function getEncryptionKey(): Buffer {
  return crypto.createHash('sha256').update(`cshabitat-drive:${config.sessionSecret}`).digest();
}

export function encryptToken(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptToken(ciphertext: string): string {
  const parts = ciphertext.split('.');
  if (parts.length !== 3) throw new Error('Invalid encrypted token format');
  const [ivB64, tagB64, dataB64] = parts;
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getEncryptionKey(),
    Buffer.from(ivB64, 'base64url')
  );
  decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, 'base64url')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export function isValidDriveId(id: string): boolean {
  return id === 'root' || /^[a-zA-Z0-9_-]{5,120}$/.test(id);
}

export function isDriveConfigured(): boolean {
  return Boolean(config.googleClientId && config.googleClientSecret);
}

export function getRedirectUri(originFallback?: string): string {
  if (config.googleRedirectUri) return config.googleRedirectUri;
  const rawBase = (config.appUrl || originFallback || `http://localhost:${config.port}`).replace(/\/+$/, '');
  return `${rawBase}/api/drive/callback`;
}

export function signOAuthState(userId: number): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: Date.now() + 10 * 60 * 1000 }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', config.sessionSecret)
    .update(`cshabitat-drive-state:${payload}`)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyOAuthState(state: string): { uid: number } | null {
  const parts = state.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac('sha256', config.sessionSecret)
    .update(`cshabitat-drive-state:${payload}`)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid: number;
      exp: number;
    };
    if (typeof data.uid !== 'number' || typeof data.exp !== 'number') return null;
    if (Date.now() > data.exp) return null;
    return { uid: data.uid };
  } catch {
    return null;
  }
}

export function buildGoogleAuthUrl(userId: number, redirectUri: string): string {
  if (!isDriveConfigured()) {
    throw new HttpError(
      501,
      'Google Drive is not configured on the server. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.'
    );
  }
  const params = new URLSearchParams({
    client_id: config.googleClientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: DRIVE_SCOPE,
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state: signOAuthState(userId),
  });
  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  id_token?: string;
}

export async function exchangeCodeForTokens(
  userId: number,
  code: string,
  redirectUri: string
): Promise<{ googleEmail: string | null }> {
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: config.googleClientId,
      client_secret: config.googleClientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    console.error('[cshabitat drive] Token exchange failed:', res.status, text);
    throw new HttpError(502, 'Failed to exchange Google authorization code.');
  }

  const tokens = (await res.json()) as TokenResponse;
  let googleEmail: string | null = null;
  if (tokens.id_token) {
    try {
      const payload = JSON.parse(
        Buffer.from(tokens.id_token.split('.')[1], 'base64url').toString('utf8')
      ) as { email?: string };
      googleEmail = payload.email ?? null;
    } catch {
      // Optional display email
    }
  }

  const expiresAt = Date.now() + (tokens.expires_in - 60) * 1000;
  const db = getDb();
  const existing = db
    .prepare('SELECT refresh_token_enc FROM drive_connections WHERE user_id = ?')
    .get(userId) as { refresh_token_enc: string | null } | undefined;

  const refreshEnc = tokens.refresh_token
    ? encryptToken(tokens.refresh_token)
    : existing?.refresh_token_enc ?? null;

  db.prepare(
    `INSERT INTO drive_connections (user_id, google_email, access_token_enc, refresh_token_enc, expires_at, updated_at)
     VALUES (?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET
       google_email = COALESCE(excluded.google_email, drive_connections.google_email),
       access_token_enc = excluded.access_token_enc,
       refresh_token_enc = COALESCE(excluded.refresh_token_enc, drive_connections.refresh_token_enc),
       expires_at = excluded.expires_at,
       updated_at = datetime('now')`
  ).run(userId, googleEmail, encryptToken(tokens.access_token), refreshEnc, expiresAt);

  return { googleEmail };
}

async function getValidAccessToken(userId: number): Promise<string> {
  const db = getDb();
  const row = db
    .prepare(
      'SELECT access_token_enc, refresh_token_enc, expires_at FROM drive_connections WHERE user_id = ?'
    )
    .get(userId) as
    | { access_token_enc: string; refresh_token_enc: string | null; expires_at: number }
    | undefined;

  if (!row) {
    throw new HttpError(401, 'Google Drive is not connected.');
  }

  if (Date.now() < row.expires_at) {
    try {
      return decryptToken(row.access_token_enc);
    } catch {
      db.prepare('DELETE FROM drive_connections WHERE user_id = ?').run(userId);
      throw new HttpError(401, 'Google Drive session expired. Please reconnect.');
    }
  }

  if (!row.refresh_token_enc) {
    throw new HttpError(401, 'Google Drive token expired. Please reconnect.');
  }

  let refreshToken: string;
  try {
    refreshToken = decryptToken(row.refresh_token_enc);
  } catch {
    db.prepare('DELETE FROM drive_connections WHERE user_id = ?').run(userId);
    throw new HttpError(401, 'Google Drive session expired. Please reconnect.');
  }

  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: config.googleClientId,
      client_secret: config.googleClientSecret,
      grant_type: 'refresh_token',
    }),
  });

  if (!res.ok) {
    db.prepare('DELETE FROM drive_connections WHERE user_id = ?').run(userId);
    throw new HttpError(401, 'Google Drive authorization was revoked. Please reconnect.');
  }

  const tokens = (await res.json()) as TokenResponse;
  const expiresAt = Date.now() + (tokens.expires_in - 60) * 1000;
  db.prepare(
    "UPDATE drive_connections SET access_token_enc = ?, expires_at = ?, updated_at = datetime('now') WHERE user_id = ?"
  ).run(encryptToken(tokens.access_token), expiresAt, userId);

  return tokens.access_token;
}

export interface DriveItem {
  id: string;
  name: string;
  mimeType: string;
  isFolder: boolean;
  size: number | null;
  modifiedTime: string | null;
  webViewLink: string | null;
}

export async function listDriveItems(
  userId: number,
  folderId = 'root',
  search = ''
): Promise<{ items: DriveItem[] }> {
  if (!isValidDriveId(folderId)) {
    throw new HttpError(400, 'Invalid Google Drive folder ID.');
  }
  const token = await getValidAccessToken(userId);

  const mimeList = [
    FOLDER_MIME,
    ...ALLOWED_MIMES.keys(),
    ...GOOGLE_DOC_EXPORTS.keys(),
  ];
  const mimeClause = mimeList.map((m) => `mimeType = '${m}'`).join(' or ');

  const clauses = ['trashed = false', `(${mimeClause})`];
  if (search.trim()) {
    clauses.push(`name contains '${escapeDriveQueryValue(search.trim())}'`);
  } else {
    clauses.push(`'${escapeDriveQueryValue(folderId)}' in parents`);
  }

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink)',
    orderBy: 'folder,name',
    pageSize: '100',
    includeItemsFromAllDrives: 'true',
    supportsAllDrives: 'true',
  });

  const res = await fetch(`${GOOGLE_DRIVE_API}/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (res.status === 401) {
    getDb().prepare('DELETE FROM drive_connections WHERE user_id = ?').run(userId);
    throw new HttpError(401, 'Google Drive session expired. Please reconnect.');
  }
  if (!res.ok) {
    throw new HttpError(502, `Google Drive API error (${res.status}).`);
  }

  const data = (await res.json()) as {
    files?: Array<{
      id: string;
      name: string;
      mimeType: string;
      size?: string;
      modifiedTime?: string;
      webViewLink?: string;
    }>;
  };

  if (!search.trim()) {
    getDb()
      .prepare('UPDATE drive_connections SET last_folder_id = ? WHERE user_id = ?')
      .run(folderId, userId);
  }

  const items: DriveItem[] = (data.files || []).map((f) => ({
    id: f.id,
    name: f.name,
    mimeType: f.mimeType,
    isFolder: f.mimeType === FOLDER_MIME,
    size: f.size ? Number(f.size) : null,
    modifiedTime: f.modifiedTime ?? null,
    webViewLink: f.webViewLink ?? null,
  }));

  return { items };
}

export async function downloadDriveFileToDisk(
  userId: number,
  fileId: string
): Promise<{
  originalName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  webViewLink: string;
}> {
  if (!isValidDriveId(fileId) || fileId === 'root') {
    throw new HttpError(400, 'Invalid Google Drive file ID.');
  }
  const token = await getValidAccessToken(userId);

  const metaRes = await fetch(
    `${GOOGLE_DRIVE_API}/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size,webViewLink&supportsAllDrives=true`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!metaRes.ok) {
    throw new HttpError(metaRes.status === 404 ? 404 : 502, 'Could not read file metadata from Google Drive.');
  }
  const meta = (await metaRes.json()) as {
    id: string;
    name: string;
    mimeType: string;
    size?: string;
    webViewLink?: string;
  };

  const googleExport = GOOGLE_DOC_EXPORTS.get(meta.mimeType);
  const directExt = ALLOWED_MIMES.get(meta.mimeType);

  let downloadUrl: string;
  let finalMime = meta.mimeType;
  let finalName = meta.name;
  let ext = directExt || path.extname(meta.name) || '.bin';

  if (googleExport) {
    downloadUrl = `${GOOGLE_DRIVE_API}/files/${encodeURIComponent(fileId)}/export?mimeType=${encodeURIComponent(googleExport.exportMime)}`;
    finalMime = googleExport.exportMime;
    ext = googleExport.ext;
    if (!finalName.toLowerCase().endsWith(ext)) {
      finalName = `${finalName}${ext}`;
    }
  } else {
    if (meta.size && Number(meta.size) > config.maxUploadBytes) {
      throw new HttpError(400, 'Selected Google Drive file exceeds the 20 MB limit.');
    }
    downloadUrl = `${GOOGLE_DRIVE_API}/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`;
  }

  const fileRes = await fetch(downloadUrl, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!fileRes.ok) {
    throw new HttpError(502, `Failed to download file from Google Drive (${fileRes.status}).`);
  }

  const arrayBuf = await fileRes.arrayBuffer();
  const buffer = Buffer.from(arrayBuf);
  if (buffer.length > config.maxUploadBytes) {
    throw new HttpError(400, 'Downloaded file exceeds the 20 MB limit.');
  }

  fs.mkdirSync(config.uploadsDir, { recursive: true });
  const safeExt = ext.slice(0, 16).replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
  const storedName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`;
  fs.writeFileSync(path.join(config.uploadsDir, storedName), buffer);

  return {
    originalName: finalName,
    storedName,
    mimeType: finalMime,
    sizeBytes: buffer.length,
    webViewLink: meta.webViewLink || `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`,
  };
}
