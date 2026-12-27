import { describe, it, expect, beforeEach } from 'vitest';
import {
  fetchCategories,
  fetchTasks,
  saveTask,
  removeTask,
  uploadTaskAttachment,
  removeTaskAttachment,
  addTaskExternalUrl,
  removeTaskExternalUrl,
  resetToSeedData,
  loadDefaultEntries,
  clearAllEntries,
  fetchProperties,
  createNewProperty,
  deleteProperty,
  fetchAdminSettings,
  saveAdminSettings,
  verifyAdminCode,
  DEFAULT_PROPERTY_ID,
} from './firebase';
import { Task } from '../types';

describe('Firebase & Data Service CRUD and Upload Handlers', () => {
  beforeEach(async () => {
    // Reset to clean seed data before each test
    await resetToSeedData();
  });

  it('initializes categories, properties and tasks from seed data', async () => {
    const categories = await fetchCategories();
    const properties = await fetchProperties();
    const tasks = await fetchTasks();

    expect(categories.length).toBeGreaterThanOrEqual(11);
    expect(properties.length).toBeGreaterThanOrEqual(2);
    expect(tasks.length).toBeGreaterThanOrEqual(140);

    const buildCategory = categories.find((c) => c.id === 'build');
    expect(buildCategory).toBeDefined();
    expect(buildCategory?.name).toBe('Build');
    expect(buildCategory?.namePt).toBe('Construção');
  });

  it('supports creating multiple properties and cloning standard template schedules', async () => {
    const newProp = await createNewProperty(
      {
        projectName: 'Cascais Sea View Villa',
        projectAddress: 'Guia, Cascais',
        clientName: 'Lord & Lady Harrington',
        clientAddress: 'London & Cascais',
        clientPhoneNumber: '+351 919 000 111',
        currency: 'EUR',
        currencySymbol: '€',
      },
      true // Clone template
    );

    expect(newProp.id).toBeDefined();
    expect(newProp.projectName).toBe('Cascais Sea View Villa');

    const allProperties = await fetchProperties();
    expect(allProperties.some((p) => p.id === newProp.id)).toBe(true);

    // Verify tasks were created for this property
    const propTasks = await fetchTasks(newProp.id);
    expect(propTasks.length).toBeGreaterThanOrEqual(140);
    expect(propTasks.every((t) => t.propertyId === newProp.id)).toBe(true);

    // Clean up
    await deleteProperty(newProp.id);
    const propertiesAfterDelete = await fetchProperties();
    expect(propertiesAfterDelete.some((p) => p.id === newProp.id)).toBe(false);
  });

  it('verifies admin passkey and updates admin settings', async () => {
    // Default passkey should verify
    const isValidDefault = await verifyAdminCode('2026');
    expect(isValidDefault).toBe(true);

    // Invalid code should fail
    const isInvalid = await verifyAdminCode('99999');
    expect(isInvalid).toBe(false);

    // Update passkey
    const currentSettings = await fetchAdminSettings();
    await saveAdminSettings({ ...currentSettings, adminCode: '8844' });

    const isValidNew = await verifyAdminCode('8844');
    expect(isValidNew).toBe(true);

    // Default passkey 2026 must no longer work once a custom passkey is set
    const isOldDefaultStillValid = await verifyAdminCode('2026');
    expect(isOldDefaultStillValid).toBe(false);
  });

  it('allows deleting the default property', async () => {
    const propsBefore = await fetchProperties();
    expect(propsBefore.some((p) => p.id === DEFAULT_PROPERTY_ID)).toBe(true);

    await deleteProperty(DEFAULT_PROPERTY_ID);
    const propsAfter = await fetchProperties();
    expect(propsAfter.some((p) => p.id === DEFAULT_PROPERTY_ID)).toBe(false);
  });

  it('saves new tasks and updates existing tasks', async () => {
    const newTask: Task = {
      id: 'test-task-custom-1',
      categoryId: 'build',
      section: 'Roof & External Envelope',
      sectionPt: 'Cobertura',
      taskName: { en: 'Chimney Flashing', pt: 'Rufos de Chaminé' },
      scope: { en: 'Lead flashing replacement', pt: 'Substituição de rufos em chumbo' },
      contractorName: 'Apex Roofing',
      estimatedBudget: 1500,
      actualCost: 1200,
      externalUrls: ['https://example.com/spec'],
      attachments: [],
    };

    await saveTask(newTask);

    const tasksAfterSave = await fetchTasks();
    const found = tasksAfterSave.find((t) => t.id === 'test-task-custom-1');
    expect(found).toBeDefined();
    expect(found?.actualCost).toBe(1200);

    // Update the task
    const updatedTask = { ...found!, actualCost: 1350 };
    await saveTask(updatedTask);

    const tasksAfterUpdate = await fetchTasks();
    const foundUpdated = tasksAfterUpdate.find((t) => t.id === 'test-task-custom-1');
    expect(foundUpdated?.actualCost).toBe(1350);
  });

  it('removes a task cleanly from the collection', async () => {
    const tasks = await fetchTasks();
    const targetId = tasks[0].id;

    await removeTask(targetId);

    const tasksAfterDelete = await fetchTasks();
    const found = tasksAfterDelete.find((t) => t.id === targetId);
    expect(found).toBeUndefined();
  });

  it('handles external URL additions, deduplication, and removal', async () => {
    const tasks = await fetchTasks();
    const taskId = tasks[0].id;

    const urls1 = await addTaskExternalUrl(taskId, 'https://specify.design/tile-a');
    expect(urls1).toContain('https://specify.design/tile-a');

    // Attempt duplicate
    const urls2 = await addTaskExternalUrl(taskId, 'https://specify.design/tile-a');
    expect(urls2.filter((u) => u === 'https://specify.design/tile-a').length).toBe(1);

    // Remove URL
    const urls3 = await removeTaskExternalUrl(taskId, 'https://specify.design/tile-a');
    expect(urls3).not.toContain('https://specify.design/tile-a');
  });

  it('handles simulated and storage file uploads for quotes and receipts with progress', async () => {
    const tasks = await fetchTasks();
    const taskId = tasks[0].id;

    const blob = new Blob(['Test invoice document content'], { type: 'application/pdf' });
    const file = new File([blob], 'Supplier_Invoice_2026.pdf', { type: 'application/pdf' });

    let progressRecorded = 0;
    const attachment = await uploadTaskAttachment(taskId, file, 'quote', (p) => {
      progressRecorded = p;
    });

    expect(attachment.id).toBeDefined();
    expect(attachment.name).toBe('Supplier_Invoice_2026.pdf');
    expect(attachment.type).toBe('quote');
    expect(attachment.url).toBeDefined();
    expect(progressRecorded).toBe(100);

    const updatedTasks = await fetchTasks();
    const updatedTask = updatedTasks.find((t) => t.id === taskId);
    expect(updatedTask?.attachments.some((a) => a.id === attachment.id)).toBe(true);

    await removeTaskAttachment(taskId, attachment.id);
    const finalTasks = await fetchTasks();
    const finalTask = finalTasks.find((t) => t.id === taskId);
    expect(finalTask?.attachments.some((a) => a.id === attachment.id)).toBe(false);
  });

  it('does not load default entries on clean startup until explicitly requested', async () => {
    // Clear all entries and simulate fresh start
    await clearAllEntries();

    const freshProperties = await fetchProperties();
    const freshTasks = await fetchTasks();

    expect(freshProperties).toEqual([]);
    expect(freshTasks).toEqual([]);

    // Now explicitly load default entries
    const loaded = await loadDefaultEntries();
    expect(loaded.properties.length).toBeGreaterThanOrEqual(4);
    expect(loaded.tasks.length).toBeGreaterThanOrEqual(140);

    const reloadedProperties = await fetchProperties();
    const reloadedTasks = await fetchTasks();
    expect(reloadedProperties.length).toBeGreaterThanOrEqual(4);
    expect(reloadedTasks.length).toBeGreaterThanOrEqual(140);

    const miranteTasks = await fetchTasks('prop-mirante-guanabara');
    const ciataTasks = await fetchTasks('prop-ciata-residencial');
    expect(miranteTasks.length).toBeGreaterThanOrEqual(50);
    expect(ciataTasks.length).toBeGreaterThanOrEqual(40);
  });
});
