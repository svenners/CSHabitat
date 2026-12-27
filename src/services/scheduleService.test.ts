import { describe, it, expect } from 'vitest';
import type { Task } from '../types';
import { initialDefaultProperties } from './firebase';
import {
  MIRANTE_PROPERTY_ID,
  buildRioNewBuildTasksForProperty,
  generateRioNewBuildProjectPlan,
} from '../seed/rioNewBuildTemplate';
import {
  syncTaskRelativeDates,
  recomputeTasksForProjectStartDate,
  cascadeTaskDateChange,
  cascadePhaseDateChange,
} from './scheduleService';

function makeTask(overrides: Partial<Task> & { id: string }): Task {
  return {
    categoryId: 'build',
    section: 'General',
    taskName: { en: overrides.id, pt: overrides.id },
    scope: { en: '', pt: '' },
    contractorName: 'Builder',
    estimatedBudget: 1000,
    actualCost: 0,
    externalUrls: [],
    attachments: [],
    ...overrides,
  };
}

describe('scheduleService — relative task dates & cascading', () => {
  const projectStart = '2026-11-15';

  it('stores startOffsetDays and durationDays relative to project start date', () => {
    const t = makeTask({ id: 't1', startDate: '2026-11-20', targetDate: '2026-11-26' });
    const synced = syncTaskRelativeDates(t, projectStart);

    expect(synced.startOffsetDays).toBe(5);
    expect(synced.durationDays).toBe(6);
    expect(synced.startDate).toBe('2026-11-20');
    expect(synced.targetDate).toBe('2026-11-26');

    const rehydrated = syncTaskRelativeDates(synced, '2026-12-01', { preferRelative: true });
    expect(rehydrated.startOffsetDays).toBe(5);
    expect(rehydrated.durationDays).toBe(6);
    expect(rehydrated.startDate).toBe('2026-12-06');
    expect(rehydrated.targetDate).toBe('2026-12-12');
  });

  it('recomputes all tasks from relative offsets when project start date changes', () => {
    const mirante = initialDefaultProperties.find((p) => p.id === MIRANTE_PROPERTY_ID)!;
    const tasks = buildRioNewBuildTasksForProperty(mirante, '2026-11-15');
    expect(tasks[0].startOffsetDays).toBe(0);
    expect(tasks[0].durationDays).toBeGreaterThanOrEqual(1);

    const { tasks: shifted, updatedTasks } = recomputeTasksForProjectStartDate(
      tasks,
      '2026-12-01',
      '2026-11-15'
    );

    expect(updatedTasks.length).toBe(tasks.length);
    expect(shifted[0].startOffsetDays).toBe(0);
    expect(shifted[0].startDate).toBe('2026-12-01');
    expect(shifted[0].durationDays).toBe(tasks[0].durationDays);
  });

  it('cascades delays and pull-backs to downstream tasks while preserving lags and ignoring unrelated tasks', () => {
    const tA = syncTaskRelativeDates(
      makeTask({ id: 'A', startOffsetDays: 0, durationDays: 4, successorIds: ['B'] }),
      projectStart,
      { preferRelative: true }
    );
    // B overlaps A by 1 day (starts day 3, ends day 8)
    const tB = syncTaskRelativeDates(
      makeTask({ id: 'B', startOffsetDays: 3, durationDays: 5, predecessorIds: ['A'], successorIds: ['C'] }),
      projectStart,
      { preferRelative: true }
    );
    // C starts right after B (starts day 8, ends day 12)
    const tC = syncTaskRelativeDates(
      makeTask({ id: 'C', startOffsetDays: 8, durationDays: 4, predecessorIds: ['B'] }),
      projectStart,
      { preferRelative: true }
    );
    // Unrelated task X
    const tX = syncTaskRelativeDates(
      makeTask({ id: 'X', startOffsetDays: 2, durationDays: 3 }),
      projectStart,
      { preferRelative: true }
    );

    const original = [tA, tB, tC, tX];

    // Delay A by +7 days (0..4 -> 7..11)
    const editedA = syncTaskRelativeDates(
      { ...tA, startDate: '2026-11-22', targetDate: '2026-11-26' },
      projectStart,
      { preferRelative: false }
    );
    const { tasks: afterDelay, cascadedTasks } = cascadeTaskDateChange(
      original,
      [editedA, tB, tC, tX],
      'A',
      projectStart
    );

    expect(cascadedTasks.map((t) => t.id).sort()).toEqual(['B', 'C']);
    expect(afterDelay.find((t) => t.id === 'B')?.startOffsetDays).toBe(10); // 3 + 7
    expect(afterDelay.find((t) => t.id === 'C')?.startOffsetDays).toBe(15); // 8 + 7
    expect(afterDelay.find((t) => t.id === 'X')?.startOffsetDays).toBe(2); // unchanged

    // Pull A back by -3 days (7..11 -> 4..8)
    const pulledA = syncTaskRelativeDates(
      { ...editedA, startDate: '2026-11-19', targetDate: '2026-11-23' },
      projectStart,
      { preferRelative: false }
    );
    const { tasks: afterPull } = cascadeTaskDateChange(
      afterDelay,
      [pulledA, ...afterDelay.filter((t) => t.id !== 'A')],
      'A',
      projectStart
    );

    expect(afterPull.find((t) => t.id === 'B')?.startOffsetDays).toBe(7);  // 10 - 3
    expect(afterPull.find((t) => t.id === 'C')?.startOffsetDays).toBe(12); // 15 - 3
  });

  it('respects multiple predecessors when pulling one predecessor earlier', () => {
    const tA = syncTaskRelativeDates(
      makeTask({ id: 'A', startOffsetDays: 5, durationDays: 5, successorIds: ['C'] }),
      projectStart,
      { preferRelative: true }
    );
    const tB = syncTaskRelativeDates(
      makeTask({ id: 'B', startOffsetDays: 5, durationDays: 5, successorIds: ['C'] }),
      projectStart,
      { preferRelative: true }
    );
    const tC = syncTaskRelativeDates(
      makeTask({ id: 'C', startOffsetDays: 10, durationDays: 4, predecessorIds: ['A', 'B'] }),
      projectStart,
      { preferRelative: true }
    );

    // Pull A earlier by 4 days while B stays at end=10 -> C must stay at 10 (respecting B)
    const pulledA = syncTaskRelativeDates(
      { ...tA, startOffsetDays: 1, durationDays: 5 },
      projectStart,
      { preferRelative: true }
    );
    const { tasks: res } = cascadeTaskDateChange(
      [tA, tB, tC],
      [pulledA, tB, tC],
      'A',
      projectStart
    );
    expect(res.find((t) => t.id === 'C')?.startOffsetDays).toBe(10);
  });

  it('cascades phase end-date changes to subsequent phases and their tasks', () => {
    const mirante = initialDefaultProperties.find((p) => p.id === MIRANTE_PROPERTY_ID)!;
    const tasks = buildRioNewBuildTasksForProperty(mirante, '2026-11-15');
    const plan = generateRioNewBuildProjectPlan(mirante, tasks, '2026-11-15');

    const phase1 = plan.phases[0];
    const phase2Before = plan.phases[1];
    const phase2TaskBefore = tasks.find((t) => t.phaseId === phase2Before.id)!;

    // Extend Phase 1 endDate by +7 days
    const extendedEnd = '2026-12-06'; // original 2026-11-29 + 7d
    const { plan: nextPlan, tasks: nextTasks, updatedTasks } = cascadePhaseDateChange(
      plan,
      tasks,
      phase1.id,
      phase1.startDate,
      extendedEnd,
      '2026-11-15'
    );

    expect(nextPlan.phases[0].endDate).toBe(extendedEnd);
    expect(nextPlan.phases[1].startDate).toBe('2026-12-06'); // shifted +7d from 2026-11-29
    expect(updatedTasks.length).toBeGreaterThan(0);

    const phase2TaskAfter = nextTasks.find((t) => t.id === phase2TaskBefore.id)!;
    expect(phase2TaskAfter.startOffsetDays).toBe((phase2TaskBefore.startOffsetDays || 0) + 7);
  });
});
