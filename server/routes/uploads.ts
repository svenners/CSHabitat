import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Router } from 'express';
import multer from 'multer';
import { config } from '../config.ts';
import { getDb } from '../db.ts';
import { HttpError } from '../types.ts';
import type { Attachment, AttachmentType, Property, Task } from '../../src/types/index.ts';

export const uploadsRouter = Router();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(config.uploadsDir, { recursive: true });
    cb(null, config.uploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').slice(0, 16).replace(/[^a-zA-Z0-9.]/g, '');
    const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    cb(null, unique);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: config.maxUploadBytes },
});

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

uploadsRouter.post(
  '/task-attachment/:taskId',
  upload.single('file'),
  (req, res, next) => {
    try {
      const { taskId } = req.params;
      const file = req.file;
      if (!file) {
        throw new HttpError(400, 'No file uploaded.');
      }

      const rawType = String(req.body?.type || 'quote');
      const attachmentType: AttachmentType = rawType === 'receipt' ? 'receipt' : 'quote';
      const uploadId = `att-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
      const uploadedAt = new Date().toISOString();
      const db = getDb();

      db.prepare(
        `INSERT INTO uploads (id, entity_type, entity_id, original_name, stored_name, mime_type, size_bytes, uploaded_at)
         VALUES (?, 'task_attachment', ?, ?, ?, ?, ?, ?)`
      ).run(
        uploadId,
        taskId,
        file.originalname,
        file.filename,
        file.mimetype || 'application/octet-stream',
        file.size,
        uploadedAt
      );

      const newAttachment: Attachment = {
        id: uploadId,
        name: file.originalname,
        type: attachmentType,
        url: `/api/uploads/${uploadId}`,
        size: formatFileSize(file.size),
        uploadedAt,
      };

      const taskRow = db.prepare('SELECT data_json FROM tasks WHERE id = ?').get(taskId) as
        | { data_json: string }
        | undefined;
      if (taskRow) {
        const task = JSON.parse(taskRow.data_json) as Task;
        task.attachments = [...(task.attachments || []), newAttachment];
        db.prepare('UPDATE tasks SET data_json = ?, updated_at = ? WHERE id = ?').run(
          JSON.stringify(task),
          uploadedAt,
          taskId
        );
      }

      res.status(201).json(newAttachment);
    } catch (err) {
      next(err);
    }
  }
);

uploadsRouter.delete('/task-attachment/:taskId/:attachmentId', (req, res, next) => {
  try {
    const { taskId, attachmentId } = req.params;
    const db = getDb();

    const taskRow = db.prepare('SELECT data_json FROM tasks WHERE id = ?').get(taskId) as
      | { data_json: string }
      | undefined;
    if (taskRow) {
      const task = JSON.parse(taskRow.data_json) as Task;
      task.attachments = (task.attachments || []).filter((a) => a.id !== attachmentId);
      db.prepare('UPDATE tasks SET data_json = ?, updated_at = ? WHERE id = ?').run(
        JSON.stringify(task),
        new Date().toISOString(),
        taskId
      );
    }

    const uploadRow = db
      .prepare('SELECT stored_name FROM uploads WHERE id = ?')
      .get(attachmentId) as { stored_name: string } | undefined;
    if (uploadRow) {
      db.prepare('DELETE FROM uploads WHERE id = ?').run(attachmentId);
      const filePath = path.join(config.uploadsDir, path.basename(uploadRow.stored_name));
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

uploadsRouter.post('/floorplan/:propertyId', upload.single('file'), (req, res, next) => {
  try {
    const { propertyId } = req.params;
    const file = req.file;
    if (!file) {
      throw new HttpError(400, 'No floorplan file uploaded.');
    }

    const uploadId = `fp-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const uploadedAt = new Date().toISOString();
    const db = getDb();

    db.prepare(
      `INSERT INTO uploads (id, entity_type, entity_id, original_name, stored_name, mime_type, size_bytes, uploaded_at)
       VALUES (?, 'floorplan', ?, ?, ?, ?, ?, ?)`
    ).run(
      uploadId,
      propertyId,
      file.originalname,
      file.filename,
      file.mimetype || 'application/octet-stream',
      file.size,
      uploadedAt
    );

    const fileUrl = `/api/uploads/${uploadId}`;
    const propRow = db.prepare('SELECT data_json FROM properties WHERE id = ?').get(propertyId) as
      | { data_json: string }
      | undefined;
    if (propRow) {
      const prop = JSON.parse(propRow.data_json) as Property;
      prop.floorplanUrl = fileUrl;
      prop.floorplanName = file.originalname;
      db.prepare('UPDATE properties SET data_json = ?, updated_at = ? WHERE id = ?').run(
        JSON.stringify(prop),
        uploadedAt,
        propertyId
      );
    }

    res.status(201).json({ url: fileUrl, name: file.originalname });
  } catch (err) {
    next(err);
  }
});

uploadsRouter.get('/:id', (req, res, next) => {
  try {
    const row = getDb()
      .prepare('SELECT original_name, stored_name, mime_type FROM uploads WHERE id = ?')
      .get(req.params.id) as
      | { original_name: string; stored_name: string; mime_type: string }
      | undefined;

    if (!row) {
      throw new HttpError(404, 'File not found.');
    }

    const safeFilePath = path.join(config.uploadsDir, path.basename(row.stored_name));
    if (!fs.existsSync(safeFilePath)) {
      throw new HttpError(404, 'File is missing from storage.');
    }

    res.setHeader('Content-Type', row.mime_type || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${row.original_name.replace(/["\\\r\n]/g, '_')}"`
    );
    res.sendFile(safeFilePath);
  } catch (err) {
    next(err);
  }
});
