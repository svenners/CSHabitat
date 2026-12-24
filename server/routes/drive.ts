import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.ts';
import { getDb } from '../db.ts';
import {
  buildGoogleAuthUrl,
  downloadDriveFileToDisk,
  exchangeCodeForTokens,
  getRedirectUri,
  isDriveConfigured,
  listDriveItems,
  verifyOAuthState,
} from '../services/googleDrive.ts';
import type { Attachment, AttachmentType, Task } from '../../src/types/index.ts';

export const driveRouter = Router();

function originFromReq(req: { protocol: string; get: (h: string) => string | undefined }): string {
  const host = req.get('host');
  return host ? `${req.protocol}://${host}` : `http://localhost:${config.port}`;
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

driveRouter.get('/drive/status', (req, res) => {
  const userId = req.user!.id;
  const row = getDb()
    .prepare('SELECT google_email, last_folder_id FROM drive_connections WHERE user_id = ?')
    .get(userId) as { google_email: string | null; last_folder_id: string } | undefined;

  res.json({
    configured: isDriveConfigured(),
    connected: Boolean(row),
    email: row?.google_email ?? null,
    lastFolderId: row?.last_folder_id ?? 'root',
  });
});

driveRouter.get('/drive/auth-url', (req, res, next) => {
  try {
    const redirectUri = getRedirectUri(originFromReq(req));
    const url = buildGoogleAuthUrl(req.user!.id, redirectUri);
    res.json({ url });
  } catch (err) {
    next(err);
  }
});

driveRouter.get('/drive/callback', async (req, res) => {
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const state = typeof req.query.state === 'string' ? req.query.state : '';
  const errorParam = typeof req.query.error === 'string' ? req.query.error : '';

  if (errorParam) {
    res.redirect('/?drive=cancelled');
    return;
  }

  const verified = verifyOAuthState(state);
  if (!code || !verified || verified.uid !== req.user!.id) {
    res.redirect('/?drive=error');
    return;
  }

  try {
    const redirectUri = getRedirectUri(originFromReq(req));
    await exchangeCodeForTokens(req.user!.id, code, redirectUri);
    res.redirect('/?drive=connected');
  } catch (err) {
    console.error('[cshabitat drive callback]', err);
    res.redirect('/?drive=error');
  }
});

driveRouter.post('/drive/disconnect', (req, res) => {
  getDb().prepare('DELETE FROM drive_connections WHERE user_id = ?').run(req.user!.id);
  res.json({ success: true });
});

driveRouter.get('/drive/files', async (req, res, next) => {
  try {
    const folderId = typeof req.query.folderId === 'string' ? req.query.folderId : 'root';
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const result = await listDriveItems(req.user!.id, folderId, search);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

const importSchema = z.object({
  fileId: z.string().min(5).max(120),
  entityType: z.enum(['task_attachment', 'financial_doc', 'floorplan']).default('financial_doc'),
  entityId: z.string().min(1).max(160).default('pending'),
  attachmentType: z.enum(['quote', 'receipt']).optional(),
});

driveRouter.post('/drive/import', async (req, res, next) => {
  try {
    const parsed = importSchema.parse(req.body);
    const downloaded = await downloadDriveFileToDisk(req.user!.id, parsed.fileId);

    const uploadId = `drv-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const uploadedAt = new Date().toISOString();
    const db = getDb();

    db.prepare(
      `INSERT INTO uploads (id, entity_type, entity_id, original_name, stored_name, mime_type, size_bytes, uploaded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      uploadId,
      parsed.entityType,
      parsed.entityId,
      downloaded.originalName,
      downloaded.storedName,
      downloaded.mimeType,
      downloaded.sizeBytes,
      uploadedAt
    );

    const fileUrl = `/api/uploads/${uploadId}`;
    const sizeFormatted = formatFileSize(downloaded.sizeBytes);

    if (parsed.entityType === 'task_attachment') {
      const attType: AttachmentType = parsed.attachmentType === 'receipt' ? 'receipt' : 'quote';
      const newAttachment: Attachment = {
        id: uploadId,
        name: downloaded.originalName,
        type: attType,
        url: fileUrl,
        size: sizeFormatted,
        uploadedAt,
      };
      const taskRow = db
        .prepare('SELECT data_json FROM tasks WHERE id = ?')
        .get(parsed.entityId) as { data_json: string } | undefined;
      if (taskRow) {
        const task = JSON.parse(taskRow.data_json) as Task;
        task.attachments = [...(task.attachments || []), newAttachment];
        db.prepare('UPDATE tasks SET data_json = ?, updated_at = ? WHERE id = ?').run(
          JSON.stringify(task),
          uploadedAt,
          parsed.entityId
        );
      }
      res.status(201).json({
        ...newAttachment,
        driveFileId: parsed.fileId,
        driveFileUrl: downloaded.webViewLink,
      });
      return;
    }

    res.status(201).json({
      id: uploadId,
      name: downloaded.originalName,
      url: fileUrl,
      size: sizeFormatted,
      mimeType: downloaded.mimeType,
      uploadedAt,
      driveFileId: parsed.fileId,
      driveFileUrl: downloaded.webViewLink,
    });
  } catch (err) {
    next(err);
  }
});
