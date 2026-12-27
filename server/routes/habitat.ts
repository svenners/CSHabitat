import { Router } from 'express';
import { getDb, getMeta, setMeta } from '../db.ts';
import { HttpError } from '../types.ts';
import seedDataRaw from '../../src/seed/renovationData.json' with { type: 'json' };
import type {
  AdminSettings,
  Category,
  FinancialDocument,
  LandlordActivity,
  ProjectPlan,
  Property,
  RentPayment,
  RepairTicket,
  SupplierProfile,
  Task,
  Tenant,
} from '../../src/types/index.ts';
import {
  isRioNewBuildProperty,
  buildRioNewBuildTasksForProperty,
  generateRioNewBuildProjectPlan,
} from '../../src/seed/rioNewBuildTemplate.ts';

export const habitatRouter = Router();

const DEFAULT_PROPERTY_ID = 'prop-villa-bellatrix';

const defaultAdminSettings: AdminSettings = {
  adminCode: '2026',
  companyName: 'CSHabitat Luxury Living Architecture',
  defaultCurrency: 'EUR',
  defaultCurrencySymbol: '€',
  defaultVatRate: 23,
  updatedAt: new Date().toISOString(),
};

const preparedSeedTasks: Task[] = (seedDataRaw.tasks as Task[]).map((t) => ({
  ...t,
  propertyId: t.propertyId || DEFAULT_PROPERTY_ID,
}));

// =========================================================================
// CATEGORIES
// =========================================================================

habitatRouter.get('/categories', (_req, res) => {
  const rows = getDb()
    .prepare('SELECT data_json FROM categories ORDER BY sort_order ASC, id ASC')
    .all() as { data_json: string }[];
  const categories = rows.map((r) => JSON.parse(r.data_json) as Category);
  res.json(categories);
});

// =========================================================================
// PROPERTIES
// =========================================================================

habitatRouter.get('/properties', (_req, res) => {
  const rows = getDb()
    .prepare('SELECT data_json FROM properties ORDER BY is_default DESC, created_at ASC')
    .all() as { data_json: string }[];
  res.json(rows.map((r) => JSON.parse(r.data_json) as Property));
});

habitatRouter.put('/properties/:id', (req, res, next) => {
  try {
    const id = req.params.id;
    const body = req.body as Property;
    if (!body || typeof body !== 'object' || !body.projectName) {
      throw new HttpError(400, 'Property projectName is required.');
    }
    const now = new Date().toISOString();
    const property: Property = {
      ...body,
      id,
      createdAt: body.createdAt || now,
    };
    getDb()
      .prepare(
        `INSERT INTO properties (id, project_name, is_default, data_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           project_name = excluded.project_name,
           is_default = excluded.is_default,
           data_json = excluded.data_json,
           updated_at = excluded.updated_at`
      )
      .run(
        property.id,
        property.projectName,
        property.isDefault ? 1 : 0,
        JSON.stringify(property),
        property.createdAt,
        now
      );
    res.json(property);
  } catch (err) {
    next(err);
  }
});

habitatRouter.post('/properties', (req, res, next) => {
  try {
    const { property: data, cloneStandardTemplate = true } = req.body as {
      property?: Omit<Property, 'id' | 'createdAt'> & { id?: string };
      cloneStandardTemplate?: boolean;
    };
    if (!data || !data.projectName) {
      throw new HttpError(400, 'Property data with projectName is required.');
    }
    const now = new Date().toISOString();
    const newId = data.id || `prop-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const newProperty: Property = {
      ...data,
      id: newId,
      createdAt: now,
      isDefault: false,
    };

    const db = getDb();
    const insertProp = db.prepare(
      `INSERT INTO properties (id, project_name, is_default, data_json, created_at, updated_at)
       VALUES (?, ?, 0, ?, ?, ?)`
    );
    const insertTask = db.prepare(
      `INSERT OR REPLACE INTO tasks (id, property_id, category_id, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?)`
    );
    const insertPlan = db.prepare(
      `INSERT OR REPLACE INTO project_plans (property_id, data_json, updated_at)
       VALUES (?, ?, ?)`
    );

    const tx = db.transaction(() => {
      insertProp.run(newProperty.id, newProperty.projectName, JSON.stringify(newProperty), now, now);
      if (cloneStandardTemplate) {
        if (isRioNewBuildProperty(newProperty)) {
          const rioTasks = buildRioNewBuildTasksForProperty(newProperty);
          for (const task of rioTasks) {
            insertTask.run(task.id, newId, task.categoryId, JSON.stringify(task), now);
          }
          const rioPlan = generateRioNewBuildProjectPlan(newProperty, rioTasks);
          insertPlan.run(newId, JSON.stringify(rioPlan), now);
        } else {
          preparedSeedTasks.forEach((templateTask, i) => {
            const cloned: Task = {
              ...templateTask,
              id: `task-${newId}-${i + 1}`,
              propertyId: newId,
              actualCost: 0,
              attachments: [],
              status: 'Not Started',
            };
            insertTask.run(cloned.id, newId, cloned.categoryId, JSON.stringify(cloned), now);
          });
        }
      }
    });
    tx();

    res.status(201).json(newProperty);
  } catch (err) {
    next(err);
  }
});

habitatRouter.delete('/properties/:id', (req, res, next) => {
  try {
    const id = req.params.id;
    const db = getDb();
    const tx = db.transaction(() => {
      db.prepare('DELETE FROM properties WHERE id = ?').run(id);
      db.prepare('DELETE FROM tasks WHERE property_id = ?').run(id);
      db.prepare('DELETE FROM project_plans WHERE property_id = ?').run(id);
    });
    tx();
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// =========================================================================
// TASKS
// =========================================================================

habitatRouter.get('/tasks', (req, res) => {
  const propertyId = typeof req.query.propertyId === 'string' ? req.query.propertyId.trim() : '';
  const db = getDb();
  const rows = propertyId
    ? (db.prepare('SELECT data_json FROM tasks WHERE property_id = ?').all(propertyId) as {
        data_json: string;
      }[])
    : (db.prepare('SELECT data_json FROM tasks').all() as { data_json: string }[]);

  const tasks = rows.map((r) => {
    const t = JSON.parse(r.data_json) as Task;
    return { ...t, propertyId: t.propertyId || DEFAULT_PROPERTY_ID };
  });
  res.json(tasks);
});

habitatRouter.put('/tasks/:id', (req, res, next) => {
  try {
    const id = req.params.id;
    const body = req.body as Task;
    if (!body || typeof body !== 'object' || !body.categoryId) {
      throw new HttpError(400, 'Task categoryId is required.');
    }
    const now = new Date().toISOString();
    const task: Task = {
      ...body,
      id,
      propertyId: body.propertyId || DEFAULT_PROPERTY_ID,
      externalUrls: Array.isArray(body.externalUrls) ? body.externalUrls : [],
      attachments: Array.isArray(body.attachments) ? body.attachments : [],
    };
    getDb()
      .prepare(
        `INSERT INTO tasks (id, property_id, category_id, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           property_id = excluded.property_id,
           category_id = excluded.category_id,
           data_json = excluded.data_json,
           updated_at = excluded.updated_at`
      )
      .run(task.id, task.propertyId, task.categoryId, JSON.stringify(task), now);
    res.json(task);
  } catch (err) {
    next(err);
  }
});

habitatRouter.delete('/tasks/:id', (req, res) => {
  getDb().prepare('DELETE FROM tasks WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

habitatRouter.post('/tasks/:id/external-urls', (req, res, next) => {
  try {
    const id = req.params.id;
    const url = String(req.body?.url || '').trim();
    const db = getDb();
    const row = db.prepare('SELECT data_json FROM tasks WHERE id = ?').get(id) as
      | { data_json: string }
      | undefined;
    if (!row) {
      throw new HttpError(404, 'Task not found.');
    }
    const task = JSON.parse(row.data_json) as Task;
    const urls = [...(task.externalUrls || [])];
    if (url && !urls.includes(url)) {
      urls.push(url);
      task.externalUrls = urls;
      db.prepare('UPDATE tasks SET data_json = ?, updated_at = ? WHERE id = ?').run(
        JSON.stringify(task),
        new Date().toISOString(),
        id
      );
    }
    res.json({ externalUrls: urls });
  } catch (err) {
    next(err);
  }
});

habitatRouter.delete('/tasks/:id/external-urls', (req, res, next) => {
  try {
    const id = req.params.id;
    const url = String(req.body?.url || '').trim();
    const db = getDb();
    const row = db.prepare('SELECT data_json FROM tasks WHERE id = ?').get(id) as
      | { data_json: string }
      | undefined;
    if (!row) {
      throw new HttpError(404, 'Task not found.');
    }
    const task = JSON.parse(row.data_json) as Task;
    const urls = (task.externalUrls || []).filter((u) => u !== url);
    task.externalUrls = urls;
    db.prepare('UPDATE tasks SET data_json = ?, updated_at = ? WHERE id = ?').run(
      JSON.stringify(task),
      new Date().toISOString(),
      id
    );
    res.json({ externalUrls: urls });
  } catch (err) {
    next(err);
  }
});

// =========================================================================
// PROJECT PLANS
// =========================================================================

habitatRouter.get('/plans/:propertyId', (req, res) => {
  const row = getDb()
    .prepare('SELECT data_json FROM project_plans WHERE property_id = ?')
    .get(req.params.propertyId) as { data_json: string } | undefined;
  res.json(row ? (JSON.parse(row.data_json) as ProjectPlan) : null);
});

habitatRouter.put('/plans/:propertyId', (req, res, next) => {
  try {
    const propertyId = req.params.propertyId;
    const plan = req.body as ProjectPlan;
    if (!plan || typeof plan !== 'object') {
      throw new HttpError(400, 'Project plan payload is required.');
    }
    const payload = { ...plan, propertyId };
    getDb()
      .prepare(
        `INSERT INTO project_plans (property_id, data_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(property_id) DO UPDATE SET
           data_json = excluded.data_json,
           updated_at = excluded.updated_at`
      )
      .run(propertyId, JSON.stringify(payload), new Date().toISOString());
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

// =========================================================================
// ADMIN SETTINGS
// =========================================================================

habitatRouter.get('/settings', (_req, res) => {
  const stored = getMeta<AdminSettings>('admin_settings');
  res.json({ ...defaultAdminSettings, ...(stored || {}) });
});

habitatRouter.put('/settings', (req, res, next) => {
  try {
    const incoming = req.body as Partial<AdminSettings>;
    const existing = getMeta<AdminSettings>('admin_settings') || defaultAdminSettings;
    const updated: AdminSettings = {
      ...defaultAdminSettings,
      ...existing,
      ...incoming,
      updatedAt: new Date().toISOString(),
    };
    setMeta('admin_settings', updated);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// =========================================================================
// FINANCIAL DOCUMENTS (INVOICES / RECEIPTS / QUOTES)
// =========================================================================

habitatRouter.get('/financial-documents', (req, res) => {
  const propertyId = typeof req.query.propertyId === 'string' ? req.query.propertyId.trim() : '';
  const db = getDb();
  const rows = propertyId
    ? (db
        .prepare('SELECT data_json FROM financial_documents WHERE property_id = ? ORDER BY created_at DESC')
        .all(propertyId) as { data_json: string }[])
    : (db
        .prepare('SELECT data_json FROM financial_documents ORDER BY created_at DESC')
        .all() as { data_json: string }[]);
  res.json(rows.map((r) => JSON.parse(r.data_json) as FinancialDocument));
});

habitatRouter.put('/financial-documents/:id', (req, res, next) => {
  try {
    const id = req.params.id;
    const body = req.body as FinancialDocument;
    if (!body || typeof body !== 'object' || !body.propertyId) {
      throw new HttpError(400, 'Financial document propertyId is required.');
    }
    const now = new Date().toISOString();
    const doc: FinancialDocument = {
      ...body,
      id,
      createdAt: body.createdAt || now,
    };
    getDb()
      .prepare(
        `INSERT INTO financial_documents (id, property_id, task_id, data_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           property_id = excluded.property_id,
           task_id = excluded.task_id,
           data_json = excluded.data_json,
           updated_at = excluded.updated_at`
      )
      .run(doc.id, doc.propertyId, doc.taskId || null, JSON.stringify(doc), doc.createdAt, now);
    res.json(doc);
  } catch (err) {
    next(err);
  }
});

habitatRouter.delete('/financial-documents/:id', (req, res) => {
  getDb().prepare('DELETE FROM financial_documents WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// =========================================================================
// SUPPLIERS & SUPPLIER PROFILES
// =========================================================================

habitatRouter.get('/suppliers', (_req, res) => {
  const names = getMeta<string[]>('suppliers') || [];
  const profiles = getMeta<SupplierProfile[]>('supplier_profiles') || [];
  res.json({ names, profiles });
});

habitatRouter.put('/suppliers', (req, res, next) => {
  try {
    const { names, profiles } = req.body as {
      names?: string[];
      profiles?: SupplierProfile[];
    };
    if (Array.isArray(names)) {
      setMeta('suppliers', names);
    }
    if (Array.isArray(profiles)) {
      setMeta('supplier_profiles', profiles);
    }
    res.json({
      names: getMeta<string[]>('suppliers') || [],
      profiles: getMeta<SupplierProfile[]>('supplier_profiles') || [],
    });
  } catch (err) {
    next(err);
  }
});

// =========================================================================
// PROPERTY MANAGEMENT (TENANTS, REPAIRS, RENT PAYMENTS, LANDLORD ACTIVITIES)
// =========================================================================

function registerCollectionRoutes<T extends { id: string; propertyId: string; createdAt?: string }>(
  routePath: string,
  tableName: 'tenants' | 'repair_tickets' | 'rent_payments' | 'landlord_activities'
) {
  habitatRouter.get(routePath, (req, res) => {
    const propertyId = typeof req.query.propertyId === 'string' ? req.query.propertyId.trim() : '';
    const db = getDb();
    const rows = propertyId
      ? (db
          .prepare(`SELECT data_json FROM ${tableName} WHERE property_id = ? ORDER BY created_at DESC`)
          .all(propertyId) as { data_json: string }[])
      : (db
          .prepare(`SELECT data_json FROM ${tableName} ORDER BY created_at DESC`)
          .all() as { data_json: string }[]);
    res.json(rows.map((r) => JSON.parse(r.data_json) as T));
  });

  habitatRouter.put(`${routePath}/:id`, (req, res, next) => {
    try {
      const id = req.params.id;
      const body = req.body as T;
      if (!body || typeof body !== 'object' || !body.propertyId) {
        throw new HttpError(400, `${tableName} propertyId is required.`);
      }
      const now = new Date().toISOString();
      const item: T = {
        ...body,
        id,
        createdAt: body.createdAt || now,
      };
      getDb()
        .prepare(
          `INSERT INTO ${tableName} (id, property_id, data_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             property_id = excluded.property_id,
             data_json = excluded.data_json,
             updated_at = excluded.updated_at`
        )
        .run(item.id, item.propertyId, JSON.stringify(item), item.createdAt, now);
      res.json(item);
    } catch (err) {
      next(err);
    }
  });

  habitatRouter.delete(`${routePath}/:id`, (req, res) => {
    getDb().prepare(`DELETE FROM ${tableName} WHERE id = ?`).run(req.params.id);
    res.json({ success: true });
  });
}

registerCollectionRoutes<Tenant>('/tenants', 'tenants');
registerCollectionRoutes<RepairTicket>('/repairs', 'repair_tickets');
registerCollectionRoutes<RentPayment>('/rent-payments', 'rent_payments');
registerCollectionRoutes<LandlordActivity>('/landlord-activities', 'landlord_activities');

// =========================================================================
// SEED DEFAULTS / CLEAR ALL
// =========================================================================

habitatRouter.post('/seed/defaults', (req, res, next) => {
  try {
    const { properties, tasks, plans } = req.body as {
      properties?: Property[];
      tasks?: Task[];
      plans?: ProjectPlan[];
    };
    const now = new Date().toISOString();
    const db = getDb();

    const insertProp = db.prepare(
      `INSERT OR REPLACE INTO properties (id, project_name, is_default, data_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    const insertTask = db.prepare(
      `INSERT OR REPLACE INTO tasks (id, property_id, category_id, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?)`
    );
    const insertPlan = db.prepare(
      `INSERT OR REPLACE INTO project_plans (property_id, data_json, updated_at)
       VALUES (?, ?, ?)`
    );

    const propsList = Array.isArray(properties) ? properties : [];
    let tasksList = Array.isArray(tasks) && tasks.length > 0 ? [...tasks] : [...preparedSeedTasks];

    // Ensure Rio new-build properties in propsList always receive their Rio default tasks if not provided
    for (const prop of propsList) {
      if (isRioNewBuildProperty(prop) && !tasksList.some((t) => t.propertyId === prop.id)) {
        tasksList = [...tasksList, ...buildRioNewBuildTasksForProperty(prop)];
      }
    }

    const plansList: ProjectPlan[] = Array.isArray(plans) ? [...plans] : [];
    for (const prop of propsList) {
      if (isRioNewBuildProperty(prop) && !plansList.some((p) => p.propertyId === prop.id)) {
        const propTasks = tasksList.filter((t) => t.propertyId === prop.id);
        plansList.push(generateRioNewBuildProjectPlan(prop, propTasks));
      }
    }

    const tx = db.transaction(() => {
      for (const prop of propsList) {
        insertProp.run(
          prop.id,
          prop.projectName,
          prop.isDefault ? 1 : 0,
          JSON.stringify(prop),
          prop.createdAt || now,
          now
        );
      }
      for (const t of tasksList) {
        const normalized: Task = { ...t, propertyId: t.propertyId || DEFAULT_PROPERTY_ID };
        insertTask.run(
          normalized.id,
          normalized.propertyId,
          normalized.categoryId,
          JSON.stringify(normalized),
          now
        );
      }
      for (const plan of plansList) {
        insertPlan.run(plan.propertyId, JSON.stringify(plan), now);
      }
      setMeta('defaults_loaded', true);
    });
    tx();

    const allProps = (
      db
        .prepare('SELECT data_json FROM properties ORDER BY is_default DESC, created_at ASC')
        .all() as { data_json: string }[]
    ).map((r) => JSON.parse(r.data_json) as Property);

    const allCats = (
      db
        .prepare('SELECT data_json FROM categories ORDER BY sort_order ASC, id ASC')
        .all() as { data_json: string }[]
    ).map((r) => JSON.parse(r.data_json) as Category);

    const allTasks = (
      db.prepare('SELECT data_json FROM tasks').all() as { data_json: string }[]
    ).map((r) => JSON.parse(r.data_json) as Task);

    res.json({ properties: allProps, categories: allCats, tasks: allTasks });
  } catch (err) {
    next(err);
  }
});

habitatRouter.post('/seed/clear', (_req, res) => {
  const db = getDb();
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM properties').run();
    db.prepare('DELETE FROM tasks').run();
    db.prepare('DELETE FROM project_plans').run();
    setMeta('defaults_loaded', false);
  });
  tx();
  res.json({ success: true });
});
