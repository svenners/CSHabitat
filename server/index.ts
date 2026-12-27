import fs from 'fs';
import path from 'path';
import express from 'express';
import { config } from './config.ts';
import { initDatabase } from './db.ts';
import { requireAuth } from './middleware/auth.ts';
import { errorHandler } from './middleware/errorHandler.ts';
import { authRouter } from './routes/auth.ts';
import { habitatRouter } from './routes/habitat.ts';
import { uploadsRouter } from './routes/uploads.ts';
import { driveRouter } from './routes/drive.ts';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Strict CORS (same-origin by default unless ALLOWED_ORIGIN is configured)
  if (config.allowedOrigin) {
    app.use((req, res, next) => {
      res.setHeader('Access-Control-Allow-Origin', config.allowedOrigin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
      next();
    });
  }

  // Allow larger JSON payloads for full backup restores & floorplan/invoice imports
  app.use(express.json({ limit: '25mb' }));

  // Public health check (for Docker / reverse proxy uptime probes)
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', app: 'cshabitat', time: new Date().toISOString() });
  });

  // Authentication endpoints (public)
  app.use('/api/auth', authRouter);

  // All remaining /api routes REQUIRE an authenticated session (or trusted Caddy forward_auth)
  app.use('/api', requireAuth);
  app.use('/api/uploads', uploadsRouter);
  app.use('/api', driveRouter);
  app.use('/api', habitatRouter);

  // Unknown API route -> JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global error handler for API
  app.use(errorHandler);

  return app;
}

async function startServer() {
  initDatabase();
  const app = createApp();

  // Static production frontend or Vite dev middleware
  const distDir = path.resolve(process.cwd(), 'dist');
  if (config.isProd && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else if (!config.isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(config.port, config.host, () => {
    console.log(
      `[cshabitat] Listening on http://${config.host}:${config.port} (${config.isProd ? 'production' : 'development'})`
    );
  });
}

// Only auto-start when executed directly (not when imported by tests)
const isTestEnv = process.env.VITEST === 'true' || process.env.NODE_ENV === 'test';
if (!isTestEnv) {
  startServer().catch((err) => {
    console.error('[cshabitat] Failed to start server:', err);
    process.exit(1);
  });
}
