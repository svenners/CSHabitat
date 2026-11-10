import { Category, Task, HubSummaryMetrics, CategorySummaryItem, RoomCostItem } from '../types';

export function calculateHubMetrics(
  categories: Category[],
  tasks: Task[],
  focusCategoryId?: string
): HubSummaryMetrics {
  // Aggregate actual costs per category from tasks
  const categoryCostMap = new Map<string, number>();
  const categoryBudgetMap = new Map<string, number>();

  // Initialize with category proposed budgets
  for (const cat of categories) {
    categoryCostMap.set(cat.id, 0);
    categoryBudgetMap.set(cat.id, cat.proposedBudget || 0);
  }

  // Sum tasks costs per category
  for (const task of tasks) {
    const currentCost = categoryCostMap.get(task.categoryId) || 0;
    categoryCostMap.set(task.categoryId, currentCost + (task.actualCost || 0));

    // If category has no hardcoded budget, accumulate from task estimates
    const currentBudget = categoryBudgetMap.get(task.categoryId) || 0;
    if (currentBudget === 0 && task.estimatedBudget) {
      categoryBudgetMap.set(task.categoryId, currentBudget + task.estimatedBudget);
    }
  }

  // Calculate totals
  let totalProposedBudget = 0;
  let totalActualCost = 0;

  const categorySummaries: CategorySummaryItem[] = categories.map((cat) => {
    const budget = categoryBudgetMap.get(cat.id) || cat.proposedBudget || 0;
    const cost = categoryCostMap.get(cat.id) || 0;
    const usedPercent = budget > 0 ? (cost / budget) * 100 : 0;
    const remaining = budget - cost;

    totalProposedBudget += budget;
    totalActualCost += cost;

    return {
      id: cat.id,
      name: cat.name,
      namePt: cat.namePt,
      budget: roundCurrency(budget),
      cost: roundCurrency(cost),
      usedPercent: roundCurrency(usedPercent),
      remaining: roundCurrency(remaining),
    };
  });

  const costDifference = roundCurrency(totalProposedBudget - totalActualCost);
  const isUnderBudget = costDifference >= 0;
  const percentUsed =
    totalProposedBudget > 0
      ? roundCurrency((totalActualCost / totalProposedBudget) * 100)
      : 0;

  // Find biggest cost area
  let biggestCostArea = {
    id: categories[0]?.id || 'build',
    name: categories[0]?.name || 'Build',
    namePt: categories[0]?.namePt || 'Construção',
    cost: 0,
  };

  for (const summary of categorySummaries) {
    if (summary.cost > biggestCostArea.cost) {
      biggestCostArea = {
        id: summary.id,
        name: summary.name,
        namePt: summary.namePt,
        cost: summary.cost,
      };
    }
  }

  // Focus Area Cost (defaults to Build or selected category)
  const targetFocus = focusCategoryId || biggestCostArea.id;
  const focusCat = categorySummaries.find((c) => c.id === targetFocus);
  const focusAreaCost = focusCat ? focusCat.cost : 0;

  // Group Summaries (Renovation Hub row 50-54)
  const getCatCost = (id: string) => categoryCostMap.get(id) || 0;

  const ffeCost = getCatCost('bathroom-ffe') + getCatCost('kitchen-ffe');
  const furnitureCost = getCatCost('living-furniture') + getCatCost('bedroom-furniture');
  const finishesCost =
    getCatCost('bathroom-finishes') +
    getCatCost('kitchen-finishes') +
    getCatCost('living-finishes') +
    getCatCost('bedroom-finishes');
  const buildCost = getCatCost('build');
  const hardwareLightingCost = getCatCost('hardware') + getCatCost('lighting');

  const groupSummaries = [
    { name: 'FF&E', namePt: 'FF&E', cost: roundCurrency(ffeCost) },
    { name: 'Furniture', namePt: 'Mobiliário', cost: roundCurrency(furnitureCost) },
    { name: 'Finishes', namePt: 'Acabamentos', cost: roundCurrency(finishesCost) },
    { name: 'Build', namePt: 'Construção', cost: roundCurrency(buildCost) },
    { name: 'Hardware & Lighting', namePt: 'Ferragens e Iluminação', cost: roundCurrency(hardwareLightingCost) },
  ];

  // Area Summaries (Renovation Hub row 50-54: Build, Kitchen, Bathroom, Bedrooms, Living)
  const kitchenAreaCost = getCatCost('kitchen-ffe') + getCatCost('kitchen-finishes');
  const bathroomAreaCost = getCatCost('bathroom-ffe') + getCatCost('bathroom-finishes');
  const bedroomsAreaCost = getCatCost('bedroom-furniture') + getCatCost('bedroom-finishes');
  const livingAreaCost = getCatCost('living-furniture') + getCatCost('living-finishes');

  const areaSummaries = [
    { name: 'Build', namePt: 'Construção', cost: roundCurrency(buildCost) },
    { name: 'Kitchen', namePt: 'Cozinha e Copa', cost: roundCurrency(kitchenAreaCost) },
    { name: 'Bathroom', namePt: 'Instalações Sanitárias', cost: roundCurrency(bathroomAreaCost) },
    { name: 'Bedrooms', namePt: 'Quartos e Suítes', cost: roundCurrency(bedroomsAreaCost) },
    { name: 'Living', namePt: 'Estar e Jantar', cost: roundCurrency(livingAreaCost) },
  ];

  // Room / Section breakdowns from tasks
  const roomBreakdowns = calculateRoomBreakdowns(tasks);

  return {
    totalProposedBudget: roundCurrency(totalProposedBudget),
    totalActualCost: roundCurrency(totalActualCost),
    costDifference,
    isUnderBudget,
    percentUsed,
    biggestCostArea,
    focusAreaCost: roundCurrency(focusAreaCost),
    categorySummaries,
    areaSummaries,
    groupSummaries,
    roomBreakdowns,
  };
}

function calculateRoomBreakdowns(tasks: Task[]) {
  const ffeTasks = tasks.filter((t) => t.categoryId.includes('ffe'));
  const furnitureTasks = tasks.filter((t) => t.categoryId.includes('furniture'));
  const finishesTasks = tasks.filter((t) => t.categoryId.includes('finishes'));
  const buildTasks = tasks.filter((t) => t.categoryId === 'build');

  return {
    ffe: aggregateBySection(ffeTasks),
    furniture: aggregateBySection(furnitureTasks),
    finishes: aggregateBySection(finishesTasks),
    build: aggregateBySection(buildTasks),
  };
}

function aggregateBySection(tasks: Task[]): RoomCostItem[] {
  const map = new Map<string, { cost: number; pt: string }>();

  for (const t of tasks) {
    const section = t.section || 'General';
    const sectionPt = t.sectionPt || section;
    const current = map.get(section) || { cost: 0, pt: sectionPt };
    current.cost += t.actualCost || 0;
    map.set(section, current);
  }

  return Array.from(map.entries()).map(([room, data]) => ({
    room,
    roomPt: data.pt,
    cost: roundCurrency(data.cost),
  }));
}

export function roundCurrency(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function formatCurrency(amount: number, symbol = '€'): string {
  const isBRL = symbol === 'R$' || symbol === 'BRL';
  const displaySymbol = isBRL ? 'R$ ' : symbol;
  const formatted = Math.abs(amount).toLocaleString(isBRL ? 'pt-BR' : 'en-GB', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${amount < 0 ? '-' : ''}${displaySymbol}${formatted}`;
}
