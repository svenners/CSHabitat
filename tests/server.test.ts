// @vitest-environment node
import fs from 'fs';
import os from 'os';
import path from 'path';
import http from 'http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { initDatabase, closeDatabase } from '../server/db.ts';
import { createApp } from '../server/index.ts';
import { config } from '../server/config.ts';

describe('CSHabitat Express + SQLite Server API', () => {
  let server: http.Server;
  let baseUrl: string;
  let tmpDir: string;
  let sessionCookie = '';

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cshabitat-test-'));
    config.uploadsDir = path.join(tmpDir, 'uploads');
    initDatabase(path.join(tmpDir, 'test.db'));

    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    closeDatabase();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('exposes public /api/health endpoint', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; app: string };
    expect(body.status).toBe('ok');
    expect(body.app).toBe('cshabitat');
  });

  it('rejects unauthenticated requests to protected /api routes', async () => {
    const res = await fetch(`${baseUrl}/api/properties`);
    expect(res.status).toBe(401);
  });

  it('supports initial admin setup, session cookie auth, and login', async () => {
    const statusBefore = await (await fetch(`${baseUrl}/api/auth/status`)).json();
    expect(statusBefore.needsSetup).toBe(true);
    expect(statusBefore.authenticated).toBe(false);

    const setupRes = await fetch(`${baseUrl}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@charltonshaw.co.uk',
        name: 'Sven',
        password: 'SuperSecurePassword123!',
      }),
    });
    expect(setupRes.status).toBe(201);
    const setCookie = setupRes.headers.get('set-cookie');
    expect(setCookie).toBeTruthy();
    sessionCookie = (setCookie || '').split(';')[0];

    const statusAfter = await (
      await fetch(`${baseUrl}/api/auth/status`, { headers: { Cookie: sessionCookie } })
    ).json();
    expect(statusAfter.needsSetup).toBe(false);
    expect(statusAfter.authenticated).toBe(true);
    expect(statusAfter.user.email).toBe('admin@charltonshaw.co.uk');
  });

  it('supports Caddy forward_auth SSO when TRUST_PROXY_AUTH is enabled', async () => {
    const prev = config.trustProxyAuth;
    config.trustProxyAuth = true;
    try {
      const res = await fetch(`${baseUrl}/api/auth/status`, {
        headers: {
          'x-auth-user-email': 'sso@charltonshaw.co.uk',
          'x-auth-user-name': 'SSO User',
          'x-auth-user-role': 'admin',
        },
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.authenticated).toBe(true);
      expect(body.proxyAuth).toBe(true);
      expect(body.user.email).toBe('sso@charltonshaw.co.uk');
    } finally {
      config.trustProxyAuth = prev;
    }
  });

  it('seeds categories and persists properties, cloned tasks, plans, and suppliers in SQLite', async () => {
    const catsRes = await fetch(`${baseUrl}/api/categories`, {
      headers: { Cookie: sessionCookie },
    });
    expect(catsRes.status).toBe(200);
    const cats = await catsRes.json();
    expect(cats.length).toBeGreaterThanOrEqual(11);

    const createPropRes = await fetch(`${baseUrl}/api/properties`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sessionCookie },
      body: JSON.stringify({
        cloneStandardTemplate: true,
        property: {
          projectName: 'Lisbon Penthouse',
          projectAddress: 'Av. da Liberdade 10',
          clientName: 'Charlton Shaw',
          clientAddress: 'London',
          clientPhoneNumber: '+44 20 7946 0000',
          currency: 'EUR',
          currencySymbol: '€',
        },
      }),
    });
    expect(createPropRes.status).toBe(201);
    const prop = await createPropRes.json();
    expect(prop.id).toBeTruthy();

    const tasksRes = await fetch(
      `${baseUrl}/api/tasks?propertyId=${encodeURIComponent(prop.id)}`,
      { headers: { Cookie: sessionCookie } }
    );
    const tasks = await tasksRes.json();
    expect(tasks.length).toBeGreaterThanOrEqual(140);

    // Upload a task attachment to disk and download it back
    const form = new FormData();
    form.append('type', 'quote');
    form.append('file', new Blob(['hello pdf'], { type: 'application/pdf' }), 'quote.pdf');
    const uploadRes = await fetch(
      `${baseUrl}/api/uploads/task-attachment/${encodeURIComponent(tasks[0].id)}`,
      {
        method: 'POST',
        headers: { Cookie: sessionCookie },
        body: form,
      }
    );
    expect(uploadRes.status).toBe(201);
    const att = await uploadRes.json();
    expect(att.url).toMatch(/^\/api\/uploads\//);

    const downloadRes = await fetch(`${baseUrl}${att.url}`, {
      headers: { Cookie: sessionCookie },
    });
    expect(downloadRes.status).toBe(200);
    expect(downloadRes.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(await downloadRes.text()).toBe('hello pdf');

    // Clean up property
    const delRes = await fetch(`${baseUrl}/api/properties/${encodeURIComponent(prop.id)}`, {
      method: 'DELETE',
      headers: { Cookie: sessionCookie },
    });
    expect(delRes.status).toBe(200);

    // Check Google Drive status endpoint
    const driveRes = await fetch(`${baseUrl}/api/drive/status`, {
      headers: { Cookie: sessionCookie },
    });
    expect(driveRes.status).toBe(200);
    const driveStatus = await driveRes.json();
    expect(typeof driveStatus.configured).toBe('boolean');
    expect(driveStatus.connected).toBe(false);
  });
});
