import type { ProjectPlan, Task } from '../types';
import { recalculatePlanTimeline } from './projectPlanService';

const MS_PER_DAY = 86400000;

export function parseIsoDateUtc(dateStr?: string): number | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (m) {
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? null : parsed;
}

export function formatIsoDateUtc(ms: number): string {
  return new Date(ms).toISOString().split('T')[0];
}

export function getTodayIsoUtc(): string {
  const now = new Date();
  return formatIsoDateUtc(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function diffDaysUtc(startDate?: string, endDate?: string): number | null {
  const s = parseIsoDateUtc(startDate);
  const e = parseIsoDateUtc(endDate);
  if (s === null || e === null) return null;
  return Math.round((e - s) / MS_PER_DAY);
}

export function addDaysIsoUtc(baseDate: string, offsetDays: number): string {
  const baseMs = parseIsoDateUtc(baseDate) ?? parseIsoDateUtc(getTodayIsoUtc())!;
  return formatIsoDateUtc(baseMs + Math.round(offsetDays) * MS_PER_DAY);
}

/**
 * Computes/syncs relative offset (startOffsetDays, durationDays) and calendar dates (startDate, targetDate)
 * for a single task relative to projectStartDate.
 *
 * - If `preferRelative` is true and startOffsetDays is defined, calendar dates are derived from projectStartDate + offset.
 * - Otherwise, if calendar dates are present, startOffsetDays and durationDays are derived from them.
 */
export function syncTaskRelativeDates(
  task: Task,
  projectStartDate?: string,
  options: { preferRelative?: boolean } = {}
): Task {
  const baseDate = projectStartDate || getTodayIsoUtc();
  const baseMs = parseIsoDateUtc(baseDate);
  if (baseMs === null) return task;

  const hasRelative = typeof task.startOffsetDays === 'number' && Number.isFinite(task.startOffsetDays);

  if (options.preferRelative && hasRelative) {
    const startOffset = Math.round(task.startOffsetDays!);
    const duration = Math.max(
      1,
      Math.round(
        typeof task.durationDays === 'number' && Number.isFinite(task.durationDays)
          ? task.durationDays
          : diffDaysUtc(task.startDate, task.targetDate) ?? 1
      )
    );
    return {
      ...task,
      startOffsetDays: startOffset,
      durationDays: duration,
      startDate: formatIsoDateUtc(baseMs + startOffset * MS_PER_DAY),
      targetDate: formatIsoDateUtc(baseMs + (startOffset + duration) * MS_PER_DAY),
    };
  }

  const startMs = parseIsoDateUtc(task.startDate);
  const targetMs = parseIsoDateUtc(task.targetDate);

  if (startMs !== null || targetMs !== null) {
    const resolvedStartMs = startMs ?? targetMs!;
    const resolvedTargetMs = targetMs !== null ? Math.max(resolvedStartMs, targetMs) : resolvedStartMs + MS_PER_DAY;
    const startOffset = Math.round((resolvedStartMs - baseMs) / MS_PER_DAY);
    const duration = Math.max(1, Math.round((resolvedTargetMs - resolvedStartMs) / MS_PER_DAY));
    return {
      ...task,
      startOffsetDays: startOffset,
      durationDays: duration,
      startDate: formatIsoDateUtc(resolvedStartMs),
      targetDate: formatIsoDateUtc(resolvedStartMs + duration * MS_PER_DAY),
    };
  }

  if (hasRelative) {
    const startOffset = Math.round(task.startOffsetDays!);
    const duration = Math.max(
      1,
      Math.round(typeof task.durationDays === 'number' && Number.isFinite(task.durationDays) ? task.durationDays : 1)
    );
    return {
      ...task,
      startOffsetDays: startOffset,
      durationDays: duration,
      startDate: formatIsoDateUtc(baseMs + startOffset * MS_PER_DAY),
      targetDate: formatIsoDateUtc(baseMs + (startOffset + duration) * MS_PER_DAY),
    };
  }

  return task;
}

/**
 * Recomputes all tasks' calendar dates from their relative offsets when the project start date changes.
 * Tasks that did not yet have startOffsetDays stored derive their offset from previousProjectStartDate first.
 */
export function recomputeTasksForProjectStartDate(
  tasks: Task[],
  newProjectStartDate: string,
  previousProjectStartDate?: string
): { tasks: Task[]; updatedTasks: Task[] } {
  const updatedTasks: Task[] = [];
  const nextTasks = tasks.map((task) => {
    const hasDates =
      typeof task.startOffsetDays === 'number' || Boolean(task.startDate) || Boolean(task.targetDate);
    if (!hasDates) return task;

    // Ensure relative offsets exist using previousProjectStartDate before applying newProjectStartDate
    const normalized =
      typeof task.startOffsetDays === 'number'
        ? task
        : syncTaskRelativeDates(task, previousProjectStartDate || newProjectStartDate, {
            preferRelative: false,
          });

    const recomputed = syncTaskRelativeDates(normalized, newProjectStartDate, {
      preferRelative: true,
    });

    if (
      recomputed.startDate !== task.startDate ||
      recomputed.targetDate !== task.targetDate ||
      recomputed.startOffsetDays !== task.startOffsetDays ||
      recomputed.durationDays !== task.durationDays
    ) {
      updatedTasks.push(recomputed);
    }
    return recomputed;
  });

  return { tasks: nextTasks, updatedTasks };
}

/**
 * Cascades date changes from an edited task to all downstream dependent tasks
 * (via predecessorIds / successorIds), preserving each dependency's relative lag/overlap
 * and each task's duration, and keeping startOffsetDays/durationDays synced to projectStartDate.
 */
export function cascadeTaskDateChange(
  previousTasks: Task[],
  nextTasksWithEdited: Task[],
  editedTaskId: string,
  projectStartDate?: string
): { tasks: Task[]; cascadedTasks: Task[] } {
  const baseDate = projectStartDate || getTodayIsoUtc();

  // Normalize both previous and current task maps so every dated task has startOffsetDays & durationDays
  const prevMap = new Map<string, Task>();
  for (const t of previousTasks) {
    prevMap.set(t.id, syncTaskRelativeDates(t, baseDate, { preferRelative: false }));
  }

  const currMap = new Map<string, Task>();
  for (const t of nextTasksWithEdited) {
    currMap.set(t.id, syncTaskRelativeDates(t, baseDate, { preferRelative: false }));
  }

  const prevEdited = prevMap.get(editedTaskId);
  const currEdited = currMap.get(editedTaskId);

  if (!currEdited || typeof currEdited.startOffsetDays !== 'number') {
    return {
      tasks: nextTasksWithEdited.map((t) => currMap.get(t.id) || t),
      cascadedTasks: [],
    };
  }

  const prevEditedEnd =
    prevEdited && typeof prevEdited.startOffsetDays === 'number'
      ? prevEdited.startOffsetDays + (prevEdited.durationDays || 1)
      : null;
  const currEditedEnd = currEdited.startOffsetDays + (currEdited.durationDays || 1);

  const prevEditedStart =
    prevEdited && typeof prevEdited.startOffsetDays === 'number' ? prevEdited.startOffsetDays : null;
  const currEditedStart = currEdited.startOffsetDays;

  // If neither start nor end changed, no downstream cascade needed
  if (prevEditedEnd !== null && prevEditedEnd === currEditedEnd && prevEditedStart === currEditedStart) {
    return {
      tasks: nextTasksWithEdited.map((t) => currMap.get(t.id) || t),
      cascadedTasks: [],
    };
  }

  // Build adjacency lists (predecessors and successors) from current graph
  const successorsOf = new Map<string, Set<string>>();
  const predecessorsOf = new Map<string, Set<string>>();

  const addEdge = (predId: string, succId: string) => {
    if (predId === succId || !currMap.has(predId) || !currMap.has(succId)) return;
    if (!successorsOf.has(predId)) successorsOf.set(predId, new Set());
    if (!predecessorsOf.has(succId)) predecessorsOf.set(succId, new Set());
    successorsOf.get(predId)!.add(succId);
    predecessorsOf.get(succId)!.add(predId);
  };

  for (const t of currMap.values()) {
    for (const predId of t.predecessorIds || []) {
      addEdge(predId, t.id);
    }
    for (const succId of t.successorIds || []) {
      addEdge(t.id, succId);
    }
  }

  // Collect all downstream tasks reachable from editedTaskId (excluding editedTaskId itself)
  const downstream = new Set<string>();
  const queue: string[] = [editedTaskId];
  while (queue.length > 0) {
    const id = queue.shift()!;
    for (const succId of successorsOf.get(id) || []) {
      if (succId !== editedTaskId && !downstream.has(succId)) {
        downstream.add(succId);
        queue.push(succId);
      }
    }
  }

  if (downstream.size === 0) {
    return {
      tasks: nextTasksWithEdited.map((t) => currMap.get(t.id) || t),
      cascadedTasks: [],
    };
  }

  // Snapshot original offsets & durations for lag calculation
  const origStart = new Map<string, number>();
  const origEnd = new Map<string, number>();
  for (const [id, t] of currMap.entries()) {
    const ref = prevMap.get(id) || t;
    if (typeof ref.startOffsetDays === 'number') {
      origStart.set(id, ref.startOffsetDays);
      origEnd.set(id, ref.startOffsetDays + (ref.durationDays || 1));
    }
  }

  // Current working offsets (updated during relaxation)
  const workStart = new Map<string, number>();
  const workDuration = new Map<string, number>();
  for (const [id, t] of currMap.entries()) {
    if (typeof t.startOffsetDays === 'number') {
      workStart.set(id, t.startOffsetDays);
      workDuration.set(id, Math.max(1, t.durationDays || 1));
    }
  }

  // Topological relaxation over downstream nodes (bounded iterations for cycle safety)
  const downstreamList = Array.from(downstream);
  const maxPasses = downstreamList.length + 2;

  for (let pass = 0; pass < maxPasses; pass++) {
    let anyChanged = false;

    for (const nodeId of downstreamList) {
      const nodeOrigStart = origStart.get(nodeId);
      if (nodeOrigStart === undefined) continue;

      const preds = Array.from(predecessorsOf.get(nodeId) || []);
      let maxRequiredStart: number | null = null;

      for (const predId of preds) {
        const predCurrStart = workStart.get(predId);
        const predCurrDur = workDuration.get(predId);
        if (predCurrStart === undefined || predCurrDur === undefined) continue;

        const predCurrEnd = predCurrStart + predCurrDur;
        const predOrigEnd = origEnd.get(predId);
        // Preserve original lag (negative = overlap, 0 = finish-to-start, positive = buffer)
        const lag = predOrigEnd !== undefined ? nodeOrigStart - predOrigEnd : 0;
        const candidateStart = predCurrEnd + lag;

        if (maxRequiredStart === null || candidateStart > maxRequiredStart) {
          maxRequiredStart = candidateStart;
        }
      }

      if (maxRequiredStart !== null) {
        const clampedStart = Math.max(0, Math.round(maxRequiredStart));
        if (workStart.get(nodeId) !== clampedStart) {
          workStart.set(nodeId, clampedStart);
          anyChanged = true;
        }
      }
    }

    if (!anyChanged) break;
  }

  const cascadedTasks: Task[] = [];
  const finalTasks = nextTasksWithEdited.map((rawTask) => {
    const synced = currMap.get(rawTask.id) || rawTask;
    if (!downstream.has(rawTask.id)) return synced;

    const newStartOffset = workStart.get(rawTask.id);
    if (newStartOffset === undefined || newStartOffset === synced.startOffsetDays) {
      return synced;
    }

    const updated = syncTaskRelativeDates(
      {
        ...synced,
        startOffsetDays: newStartOffset,
        durationDays: workDuration.get(rawTask.id) ?? synced.durationDays ?? 1,
      },
      baseDate,
      { preferRelative: true }
    );
    cascadedTasks.push(updated);
    return updated;
  });

  return { tasks: finalTasks, cascadedTasks };
}

/**
 * When a phase's dates are edited in ProjectPlanView:
 * - Shifts all subsequent phases by the end-date delta (preserving their durations & overlaps)
 * - Shifts tasks inside the edited phase (by start-date delta) and inside subsequent phases (by end-date delta)
 * - Keeps all task relative offsets (startOffsetDays) and calendar dates synced to projectStartDate.
 */
export function cascadePhaseDateChange(
  plan: ProjectPlan,
  tasks: Task[],
  editedPhaseId: string,
  newStartDate: string,
  newEndDate: string,
  projectStartDate?: string
): { plan: ProjectPlan; tasks: Task[]; updatedTasks: Task[] } {
  const baseDate = projectStartDate || plan.startDate || getTodayIsoUtc();
  const editedIdx = plan.phases.findIndex((p) => p.id === editedPhaseId);
  if (editedIdx < 0) {
    return { plan, tasks, updatedTasks: [] };
  }

  const oldPhase = plan.phases[editedIdx];
  const startDelta = diffDaysUtc(oldPhase.startDate, newStartDate) ?? 0;
  const endDelta = diffDaysUtc(oldPhase.endDate, newEndDate) ?? 0;

  const subsequentPhaseIds = new Set<string>();
  const nextPhases = plan.phases.map((p, idx) => {
    if (idx === editedIdx) {
      return {
        ...p,
        startDate: newStartDate,
        endDate: newEndDate,
      };
    }
    if (idx > editedIdx && endDelta !== 0) {
      subsequentPhaseIds.add(p.id);
      return {
        ...p,
        startDate: addDaysIsoUtc(p.startDate, endDelta),
        endDate: addDaysIsoUtc(p.endDate, endDelta),
      };
    }
    return p;
  });

  const nextPlan = recalculatePlanTimeline({ ...plan, phases: nextPhases });

  const updatedTasks: Task[] = [];
  const nextTasks = tasks.map((task) => {
    const delta =
      task.phaseId === editedPhaseId
        ? startDelta
        : task.phaseId && subsequentPhaseIds.has(task.phaseId)
        ? endDelta
        : 0;

    if (delta === 0) return task;

    const normalized = syncTaskRelativeDates(task, baseDate, { preferRelative: false });
    if (typeof normalized.startOffsetDays !== 'number') return task;

    const shifted = syncTaskRelativeDates(
      {
        ...normalized,
        startOffsetDays: Math.max(0, normalized.startOffsetDays + delta),
      },
      baseDate,
      { preferRelative: true }
    );
    updatedTasks.push(shifted);
    return shifted;
  });

  return { plan: nextPlan, tasks: nextTasks, updatedTasks };
}
