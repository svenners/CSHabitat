import crypto from 'crypto';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';

// Use explicit SESSION_SECRET in production; fallback to ephemeral CSPRNG secret if unset.
let sessionSecret = process.env.SESSION_SECRET?.trim() || '';
if (!sessionSecret) {
  sessionSecret = crypto.randomBytes(32).toString('hex');
  if (isProd) {
    console.warn(
      '[config] WARNING: SESSION_SECRET is not set. Using an ephemeral secret — active sessions will reset on restart. Set SESSION_SECRET in production.'
    );
  }
}

function normalizeBasePath(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed === '/') return '';
  return '/' + trimmed.replace(/^\/+|\/+$/g, '');
}

export const config = {
  isProd,
  port: Number(process.env.PORT) || 3001,
  host: process.env.HOST || '0.0.0.0',
  basePath: normalizeBasePath(process.env.BASE_PATH),
  databasePath: path.resolve(process.env.DATABASE_PATH || './data/cshabitat.db'),
  uploadsDir: path.resolve(process.env.UPLOADS_DIR || './data/uploads'),
  sessionSecret,
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  cookieName: 'cshabitat_session',
  sessionMaxAgeMs: 7 * 24 * 60 * 60 * 1000, // 7 days
  allowedOrigin: process.env.ALLOWED_ORIGIN?.trim() || '',
  appUrl: (process.env.APP_URL?.trim() || 'https://habitat.charltonshaw.co.uk').replace(/\/+$/, ''),
  googleClientId: process.env.GOOGLE_CLIENT_ID?.trim() || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET?.trim() || '',
  googleRedirectUri: process.env.GOOGLE_REDIRECT_URI?.trim() || '',
  trustProxyAuth: process.env.TRUST_PROXY_AUTH === 'true',
  seedDemoData: process.env.SEED_DEMO_DATA === 'true',
  maxUploadBytes: 20 * 1024 * 1024, // 20 MB
};
