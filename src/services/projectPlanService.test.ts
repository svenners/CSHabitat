import { describe, it, expect } from 'vitest';
import {
  generateDefaultProjectPlan,
  recalculatePlanTimeline,
  shiftPlanStartDate,
} from './projectPlanService';
import { Property, Task } from '../types';

describe('projectPlanService - generateDefaultProjectPlan', () => {
  const samplePropertySmall: Property = {
    id: 'prop-small',
    projectName: 'Downtown Studio',
    projectAddress: '101 City Center',
    clientName: 'Alice Smith',
    clientAddress: '101 City Center',
    clientPhoneNumber: '+351 912 345 678',
    currency: 'EUR',
    currencySymbol: '€',
    totalSize: 65,
    sizeUnit: 'm²',
    rooms: [
      { id: 'r1', name: 'Studio', namePt: 'Estúdio', areaM2: 50 },
      { id: 'r2', name: 'Bathroom', namePt: 'Banheiro', areaM2: 15 },
    ],
    startDate: '2026-05-01',
  };

  const samplePropertyVilla: Property = {
    id: 'prop-villa',
    projectName: 'Villa Bellatrix',
    projectAddress: 'Rua do Alecrim 12, Cascais',
    clientName: 'Alexander Bellatrix',
    clientAddress: 'Cascais, Portugal',
    clientPhoneNumber: '+351 919 888 777',
    currency: 'EUR',
    currencySymbol: '€',
    totalSize: 350,
    sizeUnit: 'm²',
    floorplanUrl: 'https://images.unsplash.com/sample-floorplan.jpg',
    floorplanName: 'Villa_Bellatrix_Arch_Plans.pdf',
    rooms: [
      { id: 'r1', name: 'Master Suite', namePt: 'Suíte Principal', areaM2: 32 },
      { id: 'r2', name: 'Living Room', namePt: 'Sala de Estar', areaM2: 55 },
      { id: 'r3', name: 'Kitchen', namePt: 'Cozinha', areaM2: 24 },
      { id: 'r4', name: 'Ensuite 1', namePt: 'Banheiro Suíte', areaM2: 12 },
      { id: 'r5', name: 'Guest Room', namePt: 'Quarto de Hóspedes', areaM2: 20 },
      { id: 'r6', name: 'Dining Room', namePt: 'Sala de Jantar', areaM2: 22 },
      { id: 'r7', name: 'Terrace', namePt: 'Terraço', areaM2: 40 },
      { id: 'r8', name: 'Garage', namePt: 'Garagem', areaM2: 30 },
      { id: 'r9', name: 'Laundry', namePt: 'Lavanderia', areaM2: 10 },
    ],
    startDate: '2026-04-01',
  };

  const sampleTasks: Task[] = [
    {
      id: 'task-prelim-1',
      categoryId: 'build',
      section: 'Preliminaries & Site Setup',
      taskName: { en: 'Site hoarding & safety welfare', pt: 'Tapumes e proteção' },
      scope: { en: 'Install safety barriers', pt: 'Instalar barreiras' },
      contractorName: 'BuildCorp',
      status: 'In Progress',
      estimatedBudget: 2500,
      actualCost: 2400,
      externalUrls: [],
      attachments: [],
    },
    {
      id: 'task-demo-1',
      categoryId: 'build',
      section: 'Demolition & Strip Out',
      taskName: { en: 'Internal wall removal', pt: 'Remoção de alvenarias' },
      scope: { en: 'Remove drywall partitions', pt: 'Remover drywall' },
      contractorName: 'DemoPro',
      status: 'Not Started',
      estimatedBudget: 3500,
      actualCost: 0,
      externalUrls: [],
      attachments: [],
    },
    {
      id: 'task-finish-1',
      categoryId: 'finishes',
      section: 'Tiling & Microcement',
      taskName: { en: 'Porcelain bathroom floor tiling', pt: 'Porcelanato piso' },
      scope: { en: 'Lay 60x60 tiles', pt: 'Assentar cerâmica' },
      contractorName: 'Artisans Guild',
      status: 'Not Started',
      estimatedBudget: 4200,
      actualCost: 0,
      roomId: 'r4',
      externalUrls: [],
      attachments: [],
    },
    {
      id: 'task-light-1',
      categoryId: 'lighting',
      section: 'Architectural Lighting',
      taskName: { en: 'LED recessed profiles', pt: 'Perfis de LED' },
      scope: { en: 'Install linear led tracks', pt: 'Instalar perfis lineares' },
      contractorName: 'Lumina Tech',
      status: 'Not Started',
      estimatedBudget: 1800,
      actualCost: 0,
      externalUrls: [],
      attachments: [],
    },
  ];

  it('generates a 10-phase project plan with valid timeline', () => {
    const plan = generateDefaultProjectPlan(samplePropertyVilla, sampleTasks);

    expect(plan.id).toBe('plan-prop-villa');
    expect(plan.propertyId).toBe('prop-villa');
    expect(plan.startDate).toBe('2026-04-01');
    expect(plan.phases).toHaveLength(10);
    expect(plan.totalEstimatedWeeks).toBeGreaterThan(15);
    expect(plan.targetCompletionDate).toBeDefined();

    // Verify phases order and numbering
    plan.phases.forEach((phase, index) => {
      expect(phase.phaseNumber).toBe(index + 1);
      expect(phase.durationWeeks).toBeGreaterThan(0);
      expect(phase.trades.length).toBeGreaterThan(0);
      expect(phase.tradesPt.length).toBeGreaterThan(0);
      expect(phase.milestone).toBeTruthy();
    });
  });

  it('scales duration down for small apartments and up for large properties', () => {
    const smallPlan = generateDefaultProjectPlan(samplePropertySmall, sampleTasks);
    const largePlan = generateDefaultProjectPlan(samplePropertyVilla, sampleTasks);

    expect(smallPlan.totalEstimatedWeeks).toBeLessThan(largePlan.totalEstimatedWeeks);
  });

  it('applies concurrency bonus when floorplan is available', () => {
    const villaWithoutFloorplan: Property = { ...samplePropertyVilla, floorplanUrl: undefined };
    const planWithFloorplan = generateDefaultProjectPlan(samplePropertyVilla, sampleTasks);
    const planWithoutFloorplan = generateDefaultProjectPlan(villaWithoutFloorplan, sampleTasks);

    expect(planWithFloorplan.totalEstimatedWeeks).toBeLessThanOrEqual(planWithoutFloorplan.totalEstimatedWeeks);
  });

  it('correctly maps tasks to relevant construction phases', () => {
    const plan = generateDefaultProjectPlan(samplePropertyVilla, sampleTasks);

    const phase1 = plan.phases.find((p) => p.phaseNumber === 1);
    const phase2 = plan.phases.find((p) => p.phaseNumber === 2);
    const phase7 = plan.phases.find((p) => p.phaseNumber === 7);
    const phase9 = plan.phases.find((p) => p.phaseNumber === 9);

    expect(phase1?.taskIds).toContain('task-prelim-1');
    expect(phase2?.taskIds).toContain('task-demo-1');
    expect(phase7?.taskIds).toContain('task-finish-1');
    expect(phase9?.taskIds).toContain('task-light-1');
  });

  it('supports custom start dates', () => {
    const plan = generateDefaultProjectPlan(samplePropertySmall, sampleTasks, '2027-01-15');
    expect(plan.startDate).toBe('2027-01-15');
    expect(plan.phases[0].startDate).toBe('2027-01-15');
  });

  it('recalculates timeline dates, weeks, and phase numbers when a phase is edited', () => {
    const plan = generateDefaultProjectPlan(samplePropertySmall, sampleTasks, '2027-01-01');
    const editedPhases = plan.phases.map((p, i) =>
      i === 0 ? { ...p, startDate: '2027-01-01', endDate: '2027-01-29' } : p
    );
    const updated = recalculatePlanTimeline({ ...plan, phases: editedPhases });

    expect(updated.phases[0].durationWeeks).toBe(4);
    expect(updated.phases[0].startWeek).toBe(1);
    expect(updated.phases[0].endWeek).toBe(4);
    expect(updated.startDate).toBe('2027-01-01');
  });

  it('shifts all phase dates cleanly when plan start date changes', () => {
    const plan = generateDefaultProjectPlan(samplePropertySmall, sampleTasks, '2027-01-01');
    const shifted = shiftPlanStartDate(plan, '2027-02-01');

    expect(shifted.startDate).toBe('2027-02-01');
    expect(shifted.phases[0].startDate).toBe('2027-02-01');
    expect(shifted.totalEstimatedWeeks).toBe(plan.totalEstimatedWeeks);
  });
});
