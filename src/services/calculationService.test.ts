import { describe, it, expect } from 'vitest';
import {
  calculateHubMetrics,
  roundCurrency,
  formatCurrency,
} from './calculationService';
import { Category, Task } from '../types';

describe('Renovation Hub Calculation Service', () => {
  const mockCategories: Category[] = [
    {
      id: 'build',
      name: 'Build',
      namePt: 'Construção',
      group: 'General',
      icon: 'Hammer',
      order: 1,
      proposedBudget: 50000,
      actualCost: 45000,
    },
    {
      id: 'hardware',
      name: 'Hardware',
      namePt: 'Ferragens',
      group: 'General',
      icon: 'Wrench',
      order: 2,
      proposedBudget: 5000,
      actualCost: 4000,
    },
    {
      id: 'lighting',
      name: 'Lighting',
      namePt: 'Iluminação',
      group: 'General',
      icon: 'Lightbulb',
      order: 3,
      proposedBudget: 8000,
      actualCost: 9000,
    },
    {
      id: 'bathroom-ffe',
      name: 'Bathroom FF&E',
      namePt: 'Banheiro FF&E',
      group: 'FF&E and Furniture',
      icon: 'Bath',
      order: 4,
      proposedBudget: 15000,
      actualCost: 14000,
    },
    {
      id: 'kitchen-ffe',
      name: 'Kitchen FF&E',
      namePt: 'Cozinha FF&E',
      group: 'FF&E and Furniture',
      icon: 'Utensils',
      order: 5,
      proposedBudget: 20000,
      actualCost: 21000,
    },
  ];

  const mockTasks: Task[] = [
    {
      id: 't-1',
      categoryId: 'build',
      section: 'Preliminaries & Site Setup',
      taskName: { en: 'Site setup', pt: 'Canteiro' },
      scope: { en: 'Welfare & fencing', pt: 'Proteções' },
      contractorName: 'Apex',
      estimatedBudget: 20000,
      actualCost: 18000,
      externalUrls: [],
      attachments: [],
    },
    {
      id: 't-2',
      categoryId: 'build',
      section: 'Demolition & Enabling Works',
      taskName: { en: 'Strip-out', pt: 'Demolição' },
      scope: { en: 'Internal walls', pt: 'Paredes' },
      contractorName: 'Apex',
      estimatedBudget: 30000,
      actualCost: 27000,
      externalUrls: [],
      attachments: [],
    },
    {
      id: 't-3',
      categoryId: 'hardware',
      section: 'Door Hardware',
      taskName: { en: 'Door Handle', pt: 'Puxador' },
      scope: { en: 'Solid brass', pt: 'Latão' },
      contractorName: 'Locks Ltd',
      estimatedBudget: 5000,
      actualCost: 4000,
      externalUrls: [],
      attachments: [],
    },
    {
      id: 't-4',
      categoryId: 'lighting',
      section: 'Pendant Lights',
      taskName: { en: 'Kitchen Island Pendant', pt: 'Pendente de Ilha' },
      scope: { en: 'Glass fluted', pt: 'Vidro' },
      contractorName: 'Lumen',
      estimatedBudget: 8000,
      actualCost: 9000,
      externalUrls: [],
      attachments: [],
    },
    {
      id: 't-5',
      categoryId: 'bathroom-ffe',
      section: 'Master En-Suite',
      taskName: { en: 'Double Vanity', pt: 'Bancada Dupla' },
      scope: { en: 'Oak & marble', pt: 'Carvalho' },
      contractorName: 'Woodwork Ltd',
      estimatedBudget: 15000,
      actualCost: 14000,
      externalUrls: [],
      attachments: [],
    },
    {
      id: 't-6',
      categoryId: 'kitchen-ffe',
      section: 'Kitchen',
      taskName: { en: 'Induction Cooktop', pt: 'Placa de Indução' },
      scope: { en: 'Bora Pure', pt: 'Bora Pure' },
      contractorName: 'Appliance Hub',
      estimatedBudget: 20000,
      actualCost: 21000,
      externalUrls: [],
      attachments: [],
    },
  ];

  it('accurately rolls up Total Proposed Budget and Total Actual Cost', () => {
    const metrics = calculateHubMetrics(mockCategories, mockTasks);

    // Sum of budgets: 50000 + 5000 + 8000 + 15000 + 20000 = 98000
    expect(metrics.totalProposedBudget).toBe(98000);

    // Sum of actuals: 18000 + 27000 + 4000 + 9000 + 14000 + 21000 = 93000
    expect(metrics.totalActualCost).toBe(93000);

    // Cost difference: 98000 - 93000 = 5000
    expect(metrics.costDifference).toBe(5000);
    expect(metrics.isUnderBudget).toBe(true);

    // Percent Used: (93000 / 98000) * 100 = 94.9%
    expect(metrics.percentUsed).toBeCloseTo(94.9, 1);
  });

  it('correctly determines the Biggest Cost Area', () => {
    const metrics = calculateHubMetrics(mockCategories, mockTasks);
    // Build has 45000, Kitchen FF&E has 21000, etc.
    expect(metrics.biggestCostArea.id).toBe('build');
    expect(metrics.biggestCostArea.cost).toBe(45000);
  });

  it('correctly computes Focus Area Cost dynamically based on selection', () => {
    const metricsBuild = calculateHubMetrics(mockCategories, mockTasks, 'build');
    expect(metricsBuild.focusAreaCost).toBe(45000);

    const metricsHardware = calculateHubMetrics(mockCategories, mockTasks, 'hardware');
    expect(metricsHardware.focusAreaCost).toBe(4000);

    const metricsKitchen = calculateHubMetrics(mockCategories, mockTasks, 'kitchen-ffe');
    expect(metricsKitchen.focusAreaCost).toBe(21000);
  });

  it('correctly aggregates Macro Category groups matching Hub formulas', () => {
    const metrics = calculateHubMetrics(mockCategories, mockTasks);

    const ffeGroup = metrics.groupSummaries.find((g) => g.name === 'FF&E');
    // FF&E = Bathroom FF&E (14000) + Kitchen FF&E (21000) = 35000
    expect(ffeGroup?.cost).toBe(35000);

    const hardwareLightingGroup = metrics.groupSummaries.find(
      (g) => g.name === 'Hardware & Lighting'
    );
    // Hardware (4000) + Lighting (9000) = 13000
    expect(hardwareLightingGroup?.cost).toBe(13000);

    const buildGroup = metrics.groupSummaries.find((g) => g.name === 'Build');
    expect(buildGroup?.cost).toBe(45000);
  });

  it('handles edge case when budgets are zero without throwing errors or NaN', () => {
    const emptyCategories: Category[] = [
      {
        id: 'build',
        name: 'Build',
        namePt: 'Construção',
        group: 'General',
        icon: 'Hammer',
        order: 1,
        proposedBudget: 0,
        actualCost: 0,
      },
    ];
    const emptyTasks: Task[] = [];

    const metrics = calculateHubMetrics(emptyCategories, emptyTasks);
    expect(metrics.totalProposedBudget).toBe(0);
    expect(metrics.totalActualCost).toBe(0);
    expect(metrics.percentUsed).toBe(0);
    expect(metrics.costDifference).toBe(0);
  });

  it('formats currency strings correctly with symbols and negative handling', () => {
    expect(formatCurrency(1250.5, '€')).toBe('€1,250.50');
    expect(formatCurrency(-500.25, '£')).toBe('-£500.25');
    expect(formatCurrency(0, '€')).toBe('€0.00');
    expect(formatCurrency(1250.5, 'R$')).toMatch(/R\$\s*1[.,]250[.,]50/);
    expect(formatCurrency(-350.75, 'R$')).toMatch(/-R\$\s*350[.,]75/);
  });

  it('properly rounds floating numbers to prevent rounding inaccuracies', () => {
    expect(roundCurrency(0.1 + 0.2)).toBe(0.3);
    expect(roundCurrency(14.999)).toBe(15);
  });
});
