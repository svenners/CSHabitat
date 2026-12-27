import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { config } from './config.ts';
import seedDataRaw from '../src/seed/renovationData.json' with { type: 'json' };
import type { Property, Task } from '../src/types/index.ts';
import {
  MIRANTE_PROPERTY_ID,
  CIATA_PROPERTY_ID,
  buildRioNewBuildTasksForProperty,
  generateRioNewBuildProjectPlan,
} from '../src/seed/rioNewBuildTemplate.ts';

let dbInstance: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!dbInstance) {
    throw new Error('Database has not been initialized. Call initDatabase() first.');
  }
  return dbInstance;
}

export function closeDatabase(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

export function initDatabase(customPath?: string): Database.Database {
  if (dbInstance && !customPath) return dbInstance;
  if (dbInstance && customPath) {
    dbInstance.close();
    dbInstance = null;
  }

  const targetPath = customPath || config.databasePath;
  if (targetPath !== ':memory:') {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }
  fs.mkdirSync(config.uploadsDir, { recursive: true });

  const db = new Database(targetPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      sort_order INTEGER NOT NULL DEFAULT 0,
      data_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS properties (
      id TEXT PRIMARY KEY,
      project_name TEXT NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL,
      category_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_tasks_property_id ON tasks(property_id);
    CREATE INDEX IF NOT EXISTS idx_tasks_category_id ON tasks(category_id);

    CREATE TABLE IF NOT EXISTS project_plans (
      property_id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS financial_documents (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL,
      task_id TEXT,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_fin_docs_property_id ON financial_documents(property_id);

    CREATE TABLE IF NOT EXISTS tenants (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_tenants_property_id ON tenants(property_id);

    CREATE TABLE IF NOT EXISTS repair_tickets (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_repairs_property_id ON repair_tickets(property_id);

    CREATE TABLE IF NOT EXISTS rent_payments (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_rent_payments_property_id ON rent_payments(property_id);

    CREATE TABLE IF NOT EXISTS landlord_activities (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_landlord_activities_property_id ON landlord_activities(property_id);

    CREATE TABLE IF NOT EXISTS uploads (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      uploaded_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_uploads_entity ON uploads(entity_type, entity_id);

    CREATE TABLE IF NOT EXISTS drive_connections (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      google_email TEXT,
      access_token_enc TEXT NOT NULL,
      refresh_token_enc TEXT,
      expires_at INTEGER NOT NULL,
      last_folder_id TEXT NOT NULL DEFAULT 'root',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Ensure standard categories exist
  const catCount = (db.prepare('SELECT COUNT(*) AS c FROM categories').get() as { c: number }).c;
  if (catCount === 0 && Array.isArray(seedDataRaw.categories)) {
    const insertCat = db.prepare(
      'INSERT OR REPLACE INTO categories (id, sort_order, data_json) VALUES (?, ?, ?)'
    );
    const seedCats = db.transaction(() => {
      for (const cat of seedDataRaw.categories) {
        insertCat.run(cat.id, cat.order ?? 0, JSON.stringify(cat));
      }
    });
    seedCats();
  }

  // One-time migration: populate Rio New-Build default tasks & 8-phase plans
  // on existing Mirante / Ciata properties that currently have 0 tasks or legacy UK plans
  const rioSeedMeta = db
    .prepare("SELECT value_json FROM app_meta WHERE key = 'rio_new_build_defaults_v1'")
    .get() as { value_json: string } | undefined;
  if (!rioSeedMeta) {
    const rioPropRows = db
      .prepare('SELECT id, data_json FROM properties WHERE id IN (?, ?)')
      .all(MIRANTE_PROPERTY_ID, CIATA_PROPERTY_ID) as { id: string; data_json: string }[];

    if (rioPropRows.length > 0) {
      const now = new Date().toISOString();
      const insertTask = db.prepare(
        `INSERT OR REPLACE INTO tasks (id, property_id, category_id, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?)`
      );
      const insertPlan = db.prepare(
        `INSERT OR REPLACE INTO project_plans (property_id, data_json, updated_at)
         VALUES (?, ?, ?)`
      );

      const migrateTx = db.transaction(() => {
        for (const row of rioPropRows) {
          const prop = JSON.parse(row.data_json) as Property;
          const taskCount = (
            db.prepare('SELECT COUNT(*) AS c FROM tasks WHERE property_id = ?').get(prop.id) as {
              c: number;
            }
          ).c;

          let propTasks: Task[] = [];
          if (taskCount === 0) {
            propTasks = buildRioNewBuildTasksForProperty(prop);
            for (const t of propTasks) {
              insertTask.run(t.id, prop.id, t.categoryId, JSON.stringify(t), now);
            }
          } else {
            propTasks = (
              db
                .prepare('SELECT data_json FROM tasks WHERE property_id = ?')
                .all(prop.id) as { data_json: string }[]
            ).map((r) => JSON.parse(r.data_json) as Task);
          }

          const existingPlanRow = db
            .prepare('SELECT data_json FROM project_plans WHERE property_id = ?')
            .get(prop.id) as { data_json: string } | undefined;

          const isLegacyUkPlan =
            existingPlanRow &&
            (existingPlanRow.data_json.includes('Roof, External Envelope') ||
              existingPlanRow.data_json.includes('Substructure, Groundworks'));

          if (taskCount === 0 || !existingPlanRow || isLegacyUkPlan) {
            const rioPlan = generateRioNewBuildProjectPlan(prop, propTasks);
            insertPlan.run(prop.id, JSON.stringify(rioPlan), now);
          }
        }

        db.prepare(
          `INSERT INTO app_meta (key, value_json, updated_at)
           VALUES ('rio_new_build_defaults_v1', 'true', datetime('now'))
           ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')`
        ).run();
      });
      migrateTx();
    }
  }

  dbInstance = db;
  return db;
}

export function getMeta<T>(key: string): T | null {
  const row = getDb()
    .prepare('SELECT value_json FROM app_meta WHERE key = ?')
    .get(key) as { value_json: string } | undefined;
  if (!row) return null;
  try {
    return JSON.parse(row.value_json) as T;
  } catch {
    return null;
  }
}

export function setMeta(key: string, value: unknown): void {
  getDb()
    .prepare(
      `INSERT INTO app_meta (key, value_json, updated_at)
       VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')`
    )
    .run(key, JSON.stringify(value));
}
