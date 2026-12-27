import { describe, it, expect } from 'vitest';
import { initialDefaultProperties } from '../services/firebase';
import { generateDefaultProjectPlan } from '../services/projectPlanService';
import {
  MIRANTE_PROPERTY_ID,
  CIATA_PROPERTY_ID,
  isRioNewBuildProperty,
  buildRioNewBuildTasksForProperty,
} from './rioNewBuildTemplate';

describe('Rio de Janeiro New-Build Apartment Template (Mirante & Ciata)', () => {
  const mirante = initialDefaultProperties.find((p) => p.id === MIRANTE_PROPERTY_ID)!;
  const ciata = initialDefaultProperties.find((p) => p.id === CIATA_PROPERTY_ID)!;

  it('recognizes Mirante and Ciata as Rio new-build properties', () => {
    expect(isRioNewBuildProperty(mirante)).toBe(true);
    expect(isRioNewBuildProperty(ciata)).toBe(true);
  });

  it('generates room-split furnished tasks with balcony glass and indicative BRL budgets for Mirante (2 bed / 2 bath)', () => {
    const tasks = buildRioNewBuildTasksForProperty(mirante);

    // Must split multi-room tasks across both bedrooms and both bathrooms
    expect(tasks.filter((t) => t.roomId === 'rio-dorm-1').length).toBeGreaterThanOrEqual(6);
    expect(tasks.filter((t) => t.roomId === 'rio-dorm-2').length).toBeGreaterThanOrEqual(6);
    expect(tasks.filter((t) => t.roomId === 'rio-banho-1').length).toBeGreaterThanOrEqual(7);
    expect(tasks.filter((t) => t.roomId === 'rio-banho-2').length).toBeGreaterThanOrEqual(7);
    expect(tasks.some((t) => t.roomId === 'rio-varanda' && /glass curtain|cortina de vidro/i.test(t.taskName.en))).toBe(true);
    expect(tasks.some((t) => t.categoryId === 'living-furniture')).toBe(true);
    expect(tasks.some((t) => t.categoryId === 'bedroom-furniture')).toBe(true);

    // All tasks have valid phases, dates, and valid predecessor/successor references
    const idSet = new Set(tasks.map((t) => t.id));
    for (const task of tasks) {
      expect(task.phaseId).toMatch(/^phase-[1-8]$/);
      expect(task.startDate).toBeTruthy();
      expect(task.targetDate).toBeTruthy();
      for (const pred of task.predecessorIds || []) {
        expect(idSet.has(pred)).toBe(true);
      }
      for (const succ of task.successorIds || []) {
        expect(idSet.has(succ)).toBe(true);
      }
    }

    const totalBudget = tasks.reduce((sum, t) => sum + t.estimatedBudget, 0);
    expect(totalBudget).toBeGreaterThan(150000);
    expect(totalBudget).toBeLessThan(230000);

    // Project plan uses the 8-phase Rio fit-out sequence (no UK roofing/groundworks)
    const plan = generateDefaultProjectPlan(mirante, tasks);
    expect(plan.phases).toHaveLength(8);
    expect(plan.phases.every((p) => p.taskIds.length > 0)).toBe(true);
    expect(plan.phases.some((p) => /\broof\b|groundworks/i.test(p.name))).toBe(false);
  });

  it('generates compact 1-bed / 1-bath room-split tasks and 8-phase plan for Ciata', () => {
    const miranteTasks = buildRioNewBuildTasksForProperty(mirante);
    const ciataTasks = buildRioNewBuildTasksForProperty(ciata);

    expect(ciataTasks.length).toBeLessThan(miranteTasks.length);
    expect(ciataTasks.filter((t) => t.roomId === 'ciata-quarto').length).toBeGreaterThanOrEqual(6);
    expect(ciataTasks.filter((t) => t.roomId === 'ciata-banho').length).toBeGreaterThanOrEqual(7);
    expect(ciataTasks.some((t) => t.roomId === 'ciata-varanda' && /glass curtain|cortina de vidro/i.test(t.taskName.en))).toBe(true);

    const miranteTotal = miranteTasks.reduce((s, t) => s + t.estimatedBudget, 0);
    const ciataTotal = ciataTasks.reduce((s, t) => s + t.estimatedBudget, 0);
    expect(ciataTotal).toBeGreaterThan(100000);
    expect(ciataTotal).toBeLessThan(miranteTotal);

    const plan = generateDefaultProjectPlan(ciata, ciataTasks);
    expect(plan.phases).toHaveLength(8);
    expect(plan.totalEstimatedWeeks).toBeLessThanOrEqual(
      generateDefaultProjectPlan(mirante, miranteTasks).totalEstimatedWeeks
    );
  });
});
