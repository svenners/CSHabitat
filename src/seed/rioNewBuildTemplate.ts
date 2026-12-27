import type { Property, Room, Task, ProjectPlan, ProjectPlanPhase } from '../types';

export const MIRANTE_PROPERTY_ID = 'prop-mirante-guanabara';
export const CIATA_PROPERTY_ID = 'prop-ciata-residencial';

const MS_PER_DAY = 86400000;

function parseIsoDateUtc(dateStr?: string): number {
  if (dateStr) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
    if (m) {
      return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    }
    const parsed = Date.parse(dateStr);
    if (!Number.isNaN(parsed)) return parsed;
  }
  const now = new Date();
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
}

function addDaysIso(baseMs: number, offsetDays: number): string {
  return new Date(baseMs + Math.round(offsetDays) * MS_PER_DAY).toISOString().split('T')[0];
}

/**
 * Identifies Rio de Janeiro / Brazilian new-build apartments delivered unfinished (contrapiso).
 */
export function isRioNewBuildProperty(property: Property): boolean {
  if (property.id === MIRANTE_PROPERTY_ID || property.id === CIATA_PROPERTY_ID) {
    return true;
  }
  const combined = `${property.projectName || ''} ${property.projectAddress || ''} ${property.notes || ''}`.toLowerCase();
  return (
    property.currency === 'BRL' &&
    (combined.includes('rio de janeiro') ||
      combined.includes('santo cristo') ||
      combined.includes('cury') ||
      combined.includes('alvenaria estrutural') ||
      combined.includes('contrapiso') ||
      combined.includes('mirante') ||
      combined.includes('ciata'))
  );
}

interface RioPhaseSchedule {
  id: string;
  phaseNumber: number;
  startOffsetDays: number;
  durationDays: number;
  startDate: string;
  endDate: string;
  startWeek: number;
  endWeek: number;
  durationWeeks: number;
}

function computeRioPhaseSchedules(property: Property, customStartDate?: string): {
  baseMs: number;
  startDateStr: string;
  totalEstimatedWeeks: number;
  targetCompletionDate: string;
  schedules: Record<string, RioPhaseSchedule>;
} {
  const size = property.totalSize || 50;
  const isCompact = size <= 45;
  const baseMs = parseIsoDateUtc(customStartDate || property.startDate);
  const startDateStr = addDaysIso(baseMs, 0);

  // Realistic sequential durations (in days) with practical interior fit-out overlaps:
  // Mirante (~58 m²): ~14 weeks; Ciata (~38 m²): ~12 weeks
  const rawPhases: { id: string; num: number; days: number; overlapPrevDays: number }[] = [
    { id: 'phase-1', num: 1, days: isCompact ? 11 : 14, overlapPrevDays: 0 }, // Handover, Compliance & Design
    { id: 'phase-2', num: 2, days: isCompact ? 11 : 14, overlapPrevDays: 0 }, // MEP & AC Rough-In
    { id: 'phase-3', num: 3, days: isCompact ? 11 : 14, overlapPrevDays: 2 }, // Gypsum, Waterproofing & Screed
    { id: 'phase-4', num: 4, days: isCompact ? 14 : 18, overlapPrevDays: 2 }, // Tiling, Flooring & Stonework
    { id: 'phase-5', num: 5, days: isCompact ? 10 : 11, overlapPrevDays: 2 }, // Base Paint, Balcony Glass & Shower Box
    { id: 'phase-6', num: 6, days: isCompact ? 14 : 18, overlapPrevDays: 3 }, // Custom Joinery & Second Fix
    { id: 'phase-7', num: 7, days: isCompact ? 11 : 14, overlapPrevDays: 2 }, // Final Paint, Appliances & FF&E
    { id: 'phase-8', num: 8, days: 7, overlapPrevDays: 0 },                   // Deep Clean, Commissioning & Handover
  ];

  let cursorDays = 0;
  let maxEndDays = 0;
  const schedules: Record<string, RioPhaseSchedule> = {};

  for (const p of rawPhases) {
    const startOffset = Math.max(0, cursorDays - p.overlapPrevDays);
    const endOffset = startOffset + p.days;
    const durationWeeks = Math.round((p.days / 7) * 10) / 10;
    const startWeek = Math.max(1, Math.floor(startOffset / 7) + 1);
    const endWeek = Math.max(startWeek, Math.ceil(endOffset / 7));

    schedules[p.id] = {
      id: p.id,
      phaseNumber: p.num,
      startOffsetDays: startOffset,
      durationDays: p.days,
      startDate: addDaysIso(baseMs, startOffset),
      endDate: addDaysIso(baseMs, endOffset),
      startWeek,
      endWeek,
      durationWeeks,
    };

    cursorDays = endOffset;
    if (endOffset > maxEndDays) maxEndDays = endOffset;
  }

  return {
    baseMs,
    startDateStr,
    totalEstimatedWeeks: Math.max(1, Math.round(maxEndDays / 7)),
    targetCompletionDate: addDaysIso(baseMs, maxEndDays),
    schedules,
  };
}

interface RoomGroups {
  bedrooms: Room[];
  bathrooms: Room[];
  living?: Room;
  kitchen?: Room;
  serviceArea?: Room;
  balcony?: Room;
}

function classifyRioRooms(rooms: Room[] = []): RoomGroups {
  const bedrooms: Room[] = [];
  const bathrooms: Room[] = [];
  let living: Room | undefined;
  let kitchen: Room | undefined;
  let serviceArea: Room | undefined;
  let balcony: Room | undefined;

  for (const r of rooms) {
    const label = `${r.id} ${r.name} ${r.namePt}`.toLowerCase();
    if (label.includes('dorm') || label.includes('bedroom') || label.includes('quarto') || label.includes('suíte') || label.includes('suite')) {
      bedrooms.push(r);
    } else if (label.includes('banho') || label.includes('bath') || label.includes('lavabo')) {
      bathrooms.push(r);
    } else if (label.includes('sala') || label.includes('living')) {
      living = living || r;
    } else if (label.includes('cozinha') || label.includes('kitchen')) {
      kitchen = kitchen || r;
    } else if (label.includes('serviço') || label.includes('servico') || label.includes('laundry') || label.includes('-as') || label.includes('(a.s.)')) {
      serviceArea = serviceArea || r;
    } else if (label.includes('varanda') || label.includes('balcony') || label.includes('sacada')) {
      balcony = balcony || r;
    }
  }

  return { bedrooms, bathrooms, living, kitchen, serviceArea, balcony };
}

interface DraftRioTask {
  slug: string;
  phaseId: string;
  categoryId: string;
  section: string;
  sectionPt: string;
  roomId?: string;
  taskName: { en: string; pt: string };
  scope: { en: string; pt: string };
  contractorName: string;
  estimatedBudget: number;
  priority: 'low' | 'medium' | 'high' | 'critical';
  isCritical?: boolean;
  leadTime?: string;
  predecessorSlugs?: string[];
  dayFractionStart?: number; // 0..1 within phase
  dayFractionEnd?: number;   // 0..1 within phase
}

/**
 * Generates the complete, room-split, turnkey-furnished Rio de Janeiro new-build apartment
 * default activities with indicative BRL budgets, phase links, room links, dates, and dependencies.
 */
export function buildRioNewBuildTasksForProperty(
  property: Property,
  customStartDate?: string
): Task[] {
  const size = property.totalSize || 50;
  const isCompact = size <= 45;
  const { baseMs, schedules } = computeRioPhaseSchedules(property, customStartDate);
  const rooms = classifyRioRooms(property.rooms);

  // Fallback virtual rooms if a custom Rio property was created without room definitions
  const bedrooms: Room[] =
    rooms.bedrooms.length > 0
      ? rooms.bedrooms
      : [{ id: `${property.id}-bed-1`, name: 'Master Bedroom', namePt: 'Quarto Principal', areaM2: 11 }];
  const bathrooms: Room[] =
    rooms.bathrooms.length > 0
      ? rooms.bathrooms
      : [{ id: `${property.id}-bath-1`, name: 'Bathroom', namePt: 'Banheiro', areaM2: 4 }];

  const livingId = rooms.living?.id;
  const kitchenId = rooms.kitchen?.id;
  const serviceAreaId = rooms.serviceArea?.id;
  const balconyId = rooms.balcony?.id;

  const drafts: DraftRioTask[] = [];

  // =========================================================================
  // PHASE 1: Handover, Compliance & Design
  // =========================================================================
  drafts.push(
    {
      slug: 'p1-handover',
      phaseId: 'phase-1',
      categoryId: 'build',
      section: 'Handover & Compliance',
      sectionPt: 'Vistoria e Legalização',
      taskName: {
        en: 'Developer Handover Inspection & Snagging',
        pt: 'Vistoria de Entrega de Chaves (Construtora)',
      },
      scope: {
        en: 'Inspect raw slab levels, window seals, plumbing pressure, electrical panel, and doors with the developer before signing Termo de Entrega to preserve warranty.',
        pt: 'Vistoria técnica de contrapiso, esquadrias, hidráulica, quadro elétrico e portas junto à construtora antes da assinatura do Termo de Entrega.',
      },
      contractorName: 'Engenheiro / Vistoriador',
      estimatedBudget: isCompact ? 600 : 800,
      priority: 'critical',
      isCritical: true,
      dayFractionStart: 0,
      dayFractionEnd: 0.25,
    },
    {
      slug: 'p1-utilities',
      phaseId: 'phase-1',
      categoryId: 'build',
      section: 'Handover & Compliance',
      sectionPt: 'Vistoria e Legalização',
      taskName: {
        en: 'Utility Activations (Light, Naturgy, Águas do Rio & Fiber)',
        pt: 'Ligação de Luz (Light), Gás (Naturgy), Água e Internet',
      },
      scope: {
        en: 'Request meter activation/transfer for electricity (Light), piped gas (Naturgy), water (Águas do Rio), and schedule fiber drop.',
        pt: 'Solicitar ligação/titularidade de energia (Light), gás encanado (Naturgy), água (Águas do Rio) e ponto de fibra óptica.',
      },
      contractorName: 'Proprietário / Concessionárias',
      estimatedBudget: 600,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p1-handover'],
      dayFractionStart: 0.15,
      dayFractionEnd: 0.55,
    },
    {
      slug: 'p1-design',
      phaseId: 'phase-1',
      categoryId: 'build',
      section: 'Architecture & Executive Design',
      sectionPt: 'Projeto Executivo',
      taskName: {
        en: 'Interior Architecture & Executive Drawings',
        pt: 'Projeto Arquitetônico Executivo e Paginação',
      },
      scope: {
        en: 'Full layout, electrical/lighting, plumbing/gas/AC points, gypsum ceiling plan, tile pagination, and joinery drawings compliant with alvenaria estrutural rules.',
        pt: 'Plantas executivas de layout, elétrica, iluminação, hidráulica, ar-condicionado, forro de gesso, paginação de pisos e marcenaria respeitando alvenaria estrutural.',
      },
      contractorName: 'Arquiteto de Interiores (CAU-RJ)',
      estimatedBudget: isCompact ? 4000 : 5500,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p1-handover'],
      dayFractionStart: 0.1,
      dayFractionEnd: 0.75,
    },
    {
      slug: 'p1-art-rrt',
      phaseId: 'phase-1',
      categoryId: 'build',
      section: 'Handover & Compliance',
      sectionPt: 'Vistoria e Legalização',
      taskName: {
        en: 'ART / RRT & Condominium Works Approval (NBR 16.280)',
        pt: 'Emissão de ART/RRT e Plano de Reforma (Condomínio)',
      },
      scope: {
        en: 'Issue CREA-RJ ART or CAU-RJ RRT, submit Plano de Reforma to Síndico/Administradora, register crew IDs, and book service elevator hours.',
        pt: 'Emissão de ART (CREA-RJ) ou RRT (CAU-RJ), aprovação do Plano de Reforma junto ao síndico/administradora e cadastro de prestadores.',
      },
      contractorName: 'Arquiteto / Engenheiro (ART/RRT)',
      estimatedBudget: isCompact ? 1500 : 1800,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p1-design'],
      dayFractionStart: 0.65,
      dayFractionEnd: 1.0,
    },
    {
      slug: 'p1-site-protection',
      phaseId: 'phase-1',
      categoryId: 'build',
      section: 'Site Preliminaries & Logistics',
      sectionPt: 'Proteção de Obra e Logística',
      taskName: {
        en: 'Common-Area Protection & Rubble Disposal Logistics',
        pt: 'Proteção de Áreas Comuns e Retirada de Entulho',
      },
      scope: {
        en: 'Install corrugated protection on entrance door, window frames, and service hallway; supply rubble bags and licensed disposal.',
        pt: 'Proteção de porta de entrada, esquadrias e corredor de serviço; fornecimento de sacos e retirada licenciada de entulho.',
      },
      contractorName: 'Empreiteiro Geral',
      estimatedBudget: isCompact ? 900 : 1200,
      priority: 'high',
      predecessorSlugs: ['p1-art-rrt'],
      dayFractionStart: 0.8,
      dayFractionEnd: 1.0,
    }
  );

  // =========================================================================
  // PHASE 2: MEP & AC Rough-In (Split per room for bathrooms & bedrooms)
  // =========================================================================
  drafts.push(
    {
      slug: 'p2-electrical',
      phaseId: 'phase-2',
      categoryId: 'build',
      section: 'Electrical & Data Rough-In',
      sectionPt: 'Infraestrutura Elétrica e Dados',
      taskName: {
        en: 'Electrical Panel (QDC) Upgrade & Circuit Routing (127V/220V)',
        pt: 'Adequação de Quadro Elétrico (QDC) e Pontos Elétricos/Dados',
      },
      scope: {
        en: 'Add DR/DPS protection and dedicated 220V circuits for AC, electric oven/cooktop, and washer-dryer; route new outlets, switches, and Cat6 cabling without compromising structural walls.',
        pt: 'Instalação de disjuntores DR/DPS e circuitos 220V dedicados (ar-condicionado, forno, lava e seca); novos pontos de tomada, iluminação e rede Cat6 sem rasgos estruturais.',
      },
      contractorName: 'Eletricista Predial',
      estimatedBudget: isCompact ? 3600 : 4800,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p1-art-rrt', 'p1-site-protection'],
      dayFractionStart: 0,
      dayFractionEnd: 0.75,
    },
    {
      slug: 'p2-plumbing-kitchen-as',
      phaseId: 'phase-2',
      categoryId: 'build',
      section: 'Plumbing & Gas Rough-In',
      sectionPt: 'Infraestrutura Hidráulica e Gás',
      roomId: kitchenId,
      taskName: {
        en: 'Plumbing & Drain Adjustments — Kitchen & Service Area',
        pt: 'Adequação Hidráulica e Esgoto — Cozinha e Área de Serviço',
      },
      scope: {
        en: 'Adjust hot/cold water supply and drainage points for kitchen sink, water purifier, dishwasher, laundry tub, and washer-dryer.',
        pt: 'Adequação de pontos de água fria/quente e esgoto para cuba da cozinha, purificador, tanque e máquina lava e seca.',
      },
      contractorName: 'Bombeiro Hidráulico',
      estimatedBudget: isCompact ? 1500 : 1800,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p1-art-rrt'],
      dayFractionStart: 0.05,
      dayFractionEnd: 0.6,
    },
    {
      slug: 'p2-gas',
      phaseId: 'phase-2',
      categoryId: 'build',
      section: 'Plumbing & Gas Rough-In',
      sectionPt: 'Infraestrutura Hidráulica e Gás',
      roomId: serviceAreaId,
      taskName: {
        en: 'Piped Gas Line & Water Heater Vent Prep (Naturgy)',
        pt: 'Adequação de Ponto de Gás e Exaustão do Aquecedor (Naturgy)',
      },
      scope: {
        en: 'Adjust copper/PEX piped gas points for cooktop and digital gas water heater in Service Area plus exhaust ducting per Naturgy rules.',
        pt: 'Adequação de pontos de gás encanado para cooktop e aquecedor de passagem na Área de Serviço, incluindo duto de exaustão conforme norma Naturgy.',
      },
      contractorName: 'Instalador de Gás Credenciado',
      estimatedBudget: isCompact ? 1900 : 2200,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p1-utilities', 'p1-art-rrt'],
      dayFractionStart: 0.15,
      dayFractionEnd: 0.7,
    },
    {
      slug: 'p2-ac-living',
      phaseId: 'phase-2',
      categoryId: 'build',
      section: 'HVAC / Split AC Infrastructure',
      sectionPt: 'Infraestrutura de Ar-Condicionado',
      roomId: livingId,
      taskName: {
        en: 'Split AC Infrastructure (Copper & Drain) — Living & Dining Room',
        pt: 'Infraestrutura de Ar-Condicionado Split (Cobre e Dreno) — Sala',
      },
      scope: {
        en: 'Run insulated copper refrigerant lines, 220V communication cable, and condensate drain from Living Room to technical terrace/balcony.',
        pt: 'Passagem de tubulação de cobre isolada, cabo PP 220V e dreno da Sala até a área técnica/varanda.',
      },
      contractorName: 'Técnico de Refrigeração / AC',
      estimatedBudget: 1600,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p2-electrical'],
      dayFractionStart: 0.35,
      dayFractionEnd: 1.0,
    }
  );

  bathrooms.forEach((bath, idx) => {
    drafts.push({
      slug: `p2-plumbing-bath-${idx + 1}`,
      phaseId: 'phase-2',
      categoryId: 'build',
      section: 'Plumbing & Gas Rough-In',
      sectionPt: 'Infraestrutura Hidráulica e Gás',
      roomId: bath.id,
      taskName: {
        en: `Plumbing & Mixer Rough-In — ${bath.name}`,
        pt: `Adequação Hidráulica e Registros — ${bath.namePt}`,
      },
      scope: {
        en: `Adjust hot/cold shower mixer, vanity supply, hygienic hand-spray point, and linear drain positioning in ${bath.name}.`,
        pt: `Adequação de pontos de água quente/fria, misturador/monocomando, ducha higiênica e ralo linear no ${bath.namePt}.`,
      },
      contractorName: 'Bombeiro Hidráulico',
      estimatedBudget: 900,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p1-art-rrt'],
      dayFractionStart: 0.1,
      dayFractionEnd: 0.65,
    });
  });

  bedrooms.forEach((bed, idx) => {
    drafts.push({
      slug: `p2-ac-bed-${idx + 1}`,
      phaseId: 'phase-2',
      categoryId: 'build',
      section: 'HVAC / Split AC Infrastructure',
      sectionPt: 'Infraestrutura de Ar-Condicionado',
      roomId: bed.id,
      taskName: {
        en: `Split AC Infrastructure (Copper & Drain) — ${bed.name}`,
        pt: `Infraestrutura de Ar-Condicionado Split — ${bed.namePt}`,
      },
      scope: {
        en: `Run insulated copper refrigerant piping, 220V feed, and condensate drain line for ${bed.name}.`,
        pt: `Passagem de tubulação de cobre isolada, ponto 220V e dreno embutido para o ${bed.namePt}.`,
      },
      contractorName: 'Técnico de Refrigeração / AC',
      estimatedBudget: 1500,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p2-electrical'],
      dayFractionStart: 0.4,
      dayFractionEnd: 1.0,
    });
  });

  // =========================================================================
  // PHASE 3: Gypsum Ceilings, Waterproofing & Screed (Split per room)
  // =========================================================================
  bathrooms.forEach((bath, idx) => {
    drafts.push({
      slug: `p3-waterproof-bath-${idx + 1}`,
      phaseId: 'phase-3',
      categoryId: 'build',
      section: 'Waterproofing & Screed',
      sectionPt: 'Impermeabilização e Contrapiso',
      roomId: bath.id,
      taskName: {
        en: `Wet-Area Waterproofing & 72h Flood Test — ${bath.name}`,
        pt: `Impermeabilização e Teste 72h — ${bath.namePt}`,
      },
      scope: {
        en: `Apply flexible polymeric waterproofing membrane across shower box, floor, and 30cm wall upturns in ${bath.name}, followed by 72-hour leak test.`,
        pt: `Aplicação de argamassa polimérica flexível no piso, box e rodapés (30cm) do ${bath.namePt}, com teste de lâmina d'água de 72h.`,
      },
      contractorName: 'Especialista em Impermeabilização',
      estimatedBudget: 850,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: [`p2-plumbing-bath-${idx + 1}`],
      dayFractionStart: 0,
      dayFractionEnd: 0.5,
    });
  });

  drafts.push(
    {
      slug: 'p3-waterproof-kitchen-as',
      phaseId: 'phase-3',
      categoryId: 'build',
      section: 'Waterproofing & Screed',
      sectionPt: 'Impermeabilização e Contrapiso',
      roomId: kitchenId,
      taskName: {
        en: 'Wet-Area Waterproofing — Kitchen & Service Area',
        pt: 'Impermeabilização — Cozinha e Área de Serviço',
      },
      scope: {
        en: 'Waterproof Kitchen & Service Area floor zones and wet-wall upturns around plumbing points prior to porcelain tiling.',
        pt: 'Impermeabilização do piso e áreas molhadas da Cozinha e Área de Serviço antes do assentamento de porcelanato.',
      },
      contractorName: 'Especialista em Impermeabilização',
      estimatedBudget: isCompact ? 550 : 650,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p2-plumbing-kitchen-as'],
      dayFractionStart: 0,
      dayFractionEnd: 0.45,
    },
    {
      slug: 'p3-waterproof-balcony',
      phaseId: 'phase-3',
      categoryId: 'build',
      section: 'Waterproofing & Screed',
      sectionPt: 'Impermeabilização e Contrapiso',
      roomId: balconyId,
      taskName: {
        en: 'Waterproofing & Drain Slope Check — Balcony',
        pt: 'Impermeabilização e Caimento de Ralo — Varanda',
      },
      scope: {
        en: 'Verify balcony drainage slope and apply flexible waterproofing membrane before laying exterior porcelain floor tiles.',
        pt: 'Verificação de caimento para o ralo e reforço de impermeabilização flexível na Varanda antes do porcelanato.',
      },
      contractorName: 'Especialista em Impermeabilização',
      estimatedBudget: isCompact ? 450 : 550,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p1-site-protection'],
      dayFractionStart: 0,
      dayFractionEnd: 0.45,
    },
    {
      slug: 'p3-screed',
      phaseId: 'phase-3',
      categoryId: 'build',
      section: 'Waterproofing & Screed',
      sectionPt: 'Impermeabilização e Contrapiso',
      roomId: livingId,
      taskName: {
        en: 'Subfloor Leveling & Screed Prep (Contrapiso)',
        pt: 'Regularização de Contrapiso e Nivelamento Geral',
      },
      scope: {
        en: 'Level raw concrete subfloor (contrapiso) across living room, hallway, balcony threshold, and bedrooms for flush floor transitions.',
        pt: 'Regularização e nivelamento do contrapiso bruto em todo o apartamento para transição nivelada entre porcelanato e piso vinílico.',
      },
      contractorName: 'Pedreiro / Empreiteiro Geral',
      estimatedBudget: isCompact ? 2200 : 3200,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p2-electrical'],
      dayFractionStart: 0.15,
      dayFractionEnd: 0.65,
    },
    {
      slug: 'p3-gypsum-living-kitchen',
      phaseId: 'phase-3',
      categoryId: 'build',
      section: 'Gypsum Ceilings & Drywall',
      sectionPt: 'Forro de Gesso e Drywall',
      roomId: livingId,
      taskName: {
        en: 'Gypsum Drywall Ceiling, Shadow Gaps & Curtain Pelmet — Living & Kitchen',
        pt: 'Forro de Gesso, Tabica e Cortineiro — Sala e Cozinha',
      },
      scope: {
        en: 'Install suspended drywall ceiling with perimeter shadow gap (tabica), recessed balcony curtain pelmet (cortineiro), and LED lighting coves.',
        pt: 'Execução de forro de gesso acartonado com tabica perimetral, cortineiro embutido na varanda e rasgos/sancas de iluminação.',
      },
      contractorName: 'Gesseiro Especializado',
      estimatedBudget: isCompact ? 2200 : 2800,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p2-ac-living', 'p2-electrical'],
      dayFractionStart: 0.4,
      dayFractionEnd: 1.0,
    }
  );

  bedrooms.forEach((bed, idx) => {
    drafts.push({
      slug: `p3-gypsum-bed-${idx + 1}`,
      phaseId: 'phase-3',
      categoryId: 'build',
      section: 'Gypsum Ceilings & Drywall',
      sectionPt: 'Forro de Gesso e Drywall',
      roomId: bed.id,
      taskName: {
        en: `Gypsum Ceiling & Curtain Pelmet — ${bed.name}`,
        pt: `Forro de Gesso e Cortineiro — ${bed.namePt}`,
      },
      scope: {
        en: `Install drywall ceiling, recessed window curtain pelmet (cortineiro), and lighting cutouts in ${bed.name}.`,
        pt: `Forro de gesso acartonado com cortineiro iluminado/embutido e recortes de iluminação no ${bed.namePt}.`,
      },
      contractorName: 'Gesseiro Especializado',
      estimatedBudget: 950,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: [`p2-ac-bed-${idx + 1}`],
      dayFractionStart: 0.45,
      dayFractionEnd: 1.0,
    });
  });

  bathrooms.forEach((bath, idx) => {
    drafts.push({
      slug: `p3-gypsum-bath-${idx + 1}`,
      phaseId: 'phase-3',
      categoryId: 'build',
      section: 'Gypsum Ceilings & Drywall',
      sectionPt: 'Forro de Gesso e Drywall',
      roomId: bath.id,
      taskName: {
        en: `Moisture-Resistant Gypsum Ceiling (RU) — ${bath.name}`,
        pt: `Forro de Gesso Verde (RU) — ${bath.namePt}`,
      },
      scope: {
        en: `Install moisture-resistant green drywall board (RU) with access hatch for maintenance and exhaust fan cutout in ${bath.name}.`,
        pt: `Instalação de forro de gesso acartonado verde resistente à umidade (RU) com alçapão de visita no ${bath.namePt}.`,
      },
      contractorName: 'Gesseiro Especializado',
      estimatedBudget: 450,
      priority: 'high',
      predecessorSlugs: [`p2-plumbing-bath-${idx + 1}`],
      dayFractionStart: 0.5,
      dayFractionEnd: 1.0,
    });
  });

  // =========================================================================
  // PHASE 4: Tiling, Flooring & Stonework (Marmoraria) (Split per room)
  // =========================================================================
  const bathroomStoneSlugs: string[] = [];

  drafts.push(
    {
      slug: 'p4-tile-living',
      phaseId: 'phase-4',
      categoryId: 'living-finishes',
      section: 'Porcelain & Floor Finishes',
      sectionPt: 'Porcelanatos e Pisos',
      roomId: livingId,
      taskName: {
        en: 'Rectified Porcelain Floor Tiling — Living & Dining Room',
        pt: 'Assentamento de Porcelanato Retificado — Sala de Estar/Jantar',
      },
      scope: {
        en: 'Supply and lay large-format rectified porcelain tiles with AC-III mortar, leveling spacers, and acrylic/epoxy grout.',
        pt: 'Fornecimento e assentamento de porcelanato retificado de grande formato com argamassa AC-III, niveladores e rejunte acrílico.',
      },
      contractorName: 'Azulejista / Ladrilheiro',
      estimatedBudget: isCompact ? 3600 : 4800,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p3-screed', 'p3-gypsum-living-kitchen'],
      dayFractionStart: 0,
      dayFractionEnd: 0.55,
    },
    {
      slug: 'p4-tile-balcony',
      phaseId: 'phase-4',
      categoryId: 'living-finishes',
      section: 'Porcelain & Floor Finishes',
      sectionPt: 'Porcelanatos e Pisos',
      roomId: balconyId,
      taskName: {
        en: 'Non-Slip Exterior Porcelain Tiling — Balcony',
        pt: 'Porcelanato Antiderrapante — Varanda',
      },
      scope: {
        en: 'Install exterior slip-resistant porcelain tiles matching living room level with proper slope to balcony drain.',
        pt: 'Assentamento de porcelanato antiderrapante na Varanda com caimento adequado para o ralo.',
      },
      contractorName: 'Azulejista / Ladrilheiro',
      estimatedBudget: isCompact ? 1200 : 2000,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p3-waterproof-balcony', 'p4-tile-living'],
      dayFractionStart: 0.35,
      dayFractionEnd: 0.7,
    },
    {
      slug: 'p4-tile-kitchen',
      phaseId: 'phase-4',
      categoryId: 'kitchen-finishes',
      section: 'Kitchen Tiling & Cladding',
      sectionPt: 'Revestimentos de Cozinha',
      roomId: kitchenId,
      taskName: {
        en: 'Floor & Backsplash Tiling — Kitchen',
        pt: 'Porcelanato de Piso e Revestimento de Parede — Cozinha',
      },
      scope: {
        en: 'Lay non-slip porcelain floor tiles and decorative ceramic/porcelain backsplash cladding behind countertop and cooktop.',
        pt: 'Assentamento de porcelanato de piso e revestimento cerâmico/porcelanato no frontão e parede úmida da Cozinha.',
      },
      contractorName: 'Azulejista / Ladrilheiro',
      estimatedBudget: isCompact ? 2500 : 3100,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p3-waterproof-kitchen-as'],
      dayFractionStart: 0.05,
      dayFractionEnd: 0.5,
    },
    {
      slug: 'p4-tile-as',
      phaseId: 'phase-4',
      categoryId: 'kitchen-finishes',
      section: 'Service Area Finishes',
      sectionPt: 'Revestimentos Área de Serviço',
      roomId: serviceAreaId,
      taskName: {
        en: 'Floor & Wet-Wall Tiling — Service Area (A.S.)',
        pt: 'Porcelanato e Revestimento de Parede — Área de Serviço (A.S.)',
      },
      scope: {
        en: 'Lay slip-resistant porcelain flooring and washable wet-wall tiles around laundry tub and washer-dryer area.',
        pt: 'Assentamento de piso antiderrapante e revestimento de parede lavável na Área de Serviço.',
      },
      contractorName: 'Azulejista / Ladrilheiro',
      estimatedBudget: isCompact ? 1000 : 1300,
      priority: 'high',
      predecessorSlugs: ['p3-waterproof-kitchen-as'],
      dayFractionStart: 0.15,
      dayFractionEnd: 0.55,
    }
  );

  bathrooms.forEach((bath, idx) => {
    const tileSlug = `p4-tile-bath-${idx + 1}`;
    const stoneSlug = `p4-stone-bath-${idx + 1}`;
    bathroomStoneSlugs.push(stoneSlug);

    drafts.push(
      {
        slug: tileSlug,
        phaseId: 'phase-4',
        categoryId: 'bathroom-finishes',
        section: 'Bathroom Tiling',
        sectionPt: 'Revestimentos de Banheiro',
        roomId: bath.id,
        taskName: {
          en: `Floor, Shower Walls & Linear Drain Tiling — ${bath.name}`,
          pt: `Porcelanato Piso/Parede e Ralo Linear — ${bath.namePt}`,
        },
        scope: {
          en: `Lay full-height shower/wet-wall porcelain tiles, slip-resistant floor tiles, epoxy grout, and concealed linear drain in ${bath.name}.`,
          pt: `Assentamento de porcelanato piso/paredes, rejunte epóxi e ralo linear oculto no ${bath.namePt}.`,
        },
        contractorName: 'Azulejista / Ladrilheiro',
        estimatedBudget: 3300,
        priority: 'critical',
        isCritical: true,
        predecessorSlugs: [`p3-waterproof-bath-${idx + 1}`, `p3-gypsum-bath-${idx + 1}`],
        dayFractionStart: 0.05,
        dayFractionEnd: 0.55,
      },
      {
        slug: stoneSlug,
        phaseId: 'phase-4',
        categoryId: 'bathroom-finishes',
        section: 'Bathroom Stonework (Marmoraria)',
        sectionPt: 'Marmoraria de Banheiro',
        roomId: bath.id,
        taskName: {
          en: `Stone Vanity, Recessed Niche & Shower Curb — ${bath.name}`,
          pt: `Marmoraria — Bancada, Nicho Embutido e Baguete — ${bath.namePt}`,
        },
        scope: {
          en: `Template, fabricate, and install sculpted/undermount stone vanity (Quartzo/Prime), recessed shower niche, and marble shower curb in ${bath.name}.`,
          pt: `Medição, confecção e instalação de bancada em quartzo/prime, nicho embutido no box e baguete/soleira no ${bath.namePt}.`,
        },
        contractorName: 'Marmoraria',
        estimatedBudget: 2400,
        priority: 'critical',
        isCritical: true,
        leadTime: '10–15 days',
        predecessorSlugs: [tileSlug],
        dayFractionStart: 0.55,
        dayFractionEnd: 0.9,
      }
    );
  });

  bedrooms.forEach((bed, idx) => {
    drafts.push({
      slug: `p4-floor-bed-${idx + 1}`,
      phaseId: 'phase-4',
      categoryId: 'bedroom-finishes',
      section: 'Bedroom Flooring',
      sectionPt: 'Pisos dos Quartos',
      roomId: bed.id,
      taskName: {
        en: `Vinyl / Laminate Flooring & Leveling Primer — ${bed.name}`,
        pt: `Piso Vinílico / Laminado com Massa Niveladora — ${bed.namePt}`,
      },
      scope: {
        en: `Apply self-leveling compound (massa niveladora) and install acoustic click/glued LVT vinyl or laminate flooring in ${bed.name}.`,
        pt: `Aplicação de massa autonivelante e instalação de piso vinílico/laminado com conforto acústico no ${bed.namePt}.`,
      },
      contractorName: 'Instalador de Piso Vinílico',
      estimatedBudget: isCompact ? 2500 : 2400,
      priority: 'high',
      predecessorSlugs: ['p3-screed', `p3-gypsum-bed-${idx + 1}`],
      dayFractionStart: 0.45,
      dayFractionEnd: 0.85,
    });
  });

  drafts.push(
    {
      slug: 'p4-skirting',
      phaseId: 'phase-4',
      categoryId: 'living-finishes',
      section: 'Skirting & Trim',
      sectionPt: 'Rodapés e Guarnições',
      roomId: livingId,
      taskName: {
        en: 'Polystyrene Skirting Boards (Santa Luzia) — Whole Apartment',
        pt: 'Instalação de Rodapés de Poliestireno (Santa Luzia)',
      },
      scope: {
        en: 'Supply and install waterproof white polystyrene skirting boards (10–15 cm) across living room, hallway, and bedrooms.',
        pt: 'Fornecimento e instalação de rodapés brancos de poliestireno (10–15 cm) na sala, circulação e quartos.',
      },
      contractorName: 'Instalador de Acabamentos',
      estimatedBudget: isCompact ? 1300 : 1900,
      priority: 'medium',
      predecessorSlugs: ['p4-tile-living', 'p4-floor-bed-1'],
      dayFractionStart: 0.75,
      dayFractionEnd: 0.95,
    },
    {
      slug: 'p4-stone-kitchen-as',
      phaseId: 'phase-4',
      categoryId: 'kitchen-finishes',
      section: 'Kitchen Stonework (Marmoraria)',
      sectionPt: 'Marmoraria Cozinha e A.S.',
      roomId: kitchenId,
      taskName: {
        en: 'Quartz / Granite Kitchen Countertop, Laundry Stone & Thresholds',
        pt: 'Marmoraria — Bancada Cozinha, Tanque A.S. e Soleiras',
      },
      scope: {
        en: 'Template and install granite (São Gabriel/Itaúnas) or quartz kitchen countertop with sink/cooktop cutouts, laundry stone counter, and door thresholds (soleiras).',
        pt: 'Medição e instalação de bancada de cozinha (Granito São Gabriel/Quartzo) com recortes de cuba/cooktop, bancada da A.S. e soleiras.',
      },
      contractorName: 'Marmoraria',
      estimatedBudget: isCompact ? 4600 : 6200,
      priority: 'critical',
      isCritical: true,
      leadTime: '10–15 days',
      predecessorSlugs: ['p4-tile-kitchen', 'p4-tile-as'],
      dayFractionStart: 0.55,
      dayFractionEnd: 0.9,
    },
    {
      slug: 'p4-joinery-measure',
      phaseId: 'phase-4',
      categoryId: 'build',
      section: 'Joinery Engineering Gate',
      sectionPt: 'Marco de Marcenaria',
      taskName: {
        en: 'Final Laser Measurement for Custom Joinery (Medição Fina)',
        pt: 'Medição Fina da Marcenaria Planejada (Liberação de Produção)',
      },
      scope: {
        en: 'Critical production gate: joinery factory laser-measures finished walls, ceilings, floors, and stone countertops to release fabrication.',
        pt: 'Marco crítico: medição a laser final após pisos, gesso e marmoraria para liberar a produção da marcenaria planejada.',
      },
      contractorName: 'Marcenaria Planejada',
      estimatedBudget: 0,
      priority: 'critical',
      isCritical: true,
      leadTime: '30–40 days fabrication',
      predecessorSlugs: ['p4-stone-kitchen-as', ...bathroomStoneSlugs],
      dayFractionStart: 0.9,
      dayFractionEnd: 1.0,
    }
  );

  // =========================================================================
  // PHASE 5: Base Paint, Balcony Glass Curtain & Shower Enclosures
  // =========================================================================
  drafts.push(
    {
      slug: 'p5-paint-living',
      phaseId: 'phase-5',
      categoryId: 'living-finishes',
      section: 'Painting & Wall Prep',
      sectionPt: 'Pintura Base e Emassamento',
      roomId: livingId,
      taskName: {
        en: 'Wall Skimming, Primer & 1st Paint Coat — Living & Hall',
        pt: 'Massa Corrida, Selador e 1ª Demão — Sala e Circulação',
      },
      scope: {
        en: 'Apply PVA/acrylic putty skim coat, sand smooth, seal ceilings/walls, and apply first coat of washable matte/satin acrylic paint (Suvinil/Coral).',
        pt: 'Aplicação de massa corrida/acrílica, lixamento, fundo selador e 1ª demão de tinta acrílica lavável (Suvinil/Coral) na Sala e circulação.',
      },
      contractorName: 'Pintor Profissional',
      estimatedBudget: isCompact ? 2400 : 3400,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p4-tile-living', 'p4-skirting'],
      dayFractionStart: 0,
      dayFractionEnd: 0.75,
    },
    {
      slug: 'p5-balcony-glass',
      phaseId: 'phase-5',
      categoryId: 'hardware',
      section: 'Glazing & Balcony Enclosure',
      sectionPt: 'Envidraçamento de Varanda',
      roomId: balconyId,
      taskName: {
        en: 'Balcony Glass Curtain Enclosure (Cortina de Vidro)',
        pt: 'Envidraçamento de Varanda com Cortina de Vidro (Padrão Cond.)',
      },
      scope: {
        en: 'Supply and install retractable laminated/tempered glass curtain system compliant with condominium facade rules, including aluminum tracks and weather seals.',
        pt: 'Fornecimento e instalação de fechamento de varanda com cortina de vidro retrátil no padrão do condomínio, com vedação e trilhos.',
      },
      contractorName: 'Vidraçaria Especializada',
      estimatedBudget: isCompact ? 5200 : 7500,
      priority: 'high',
      leadTime: '15–20 days',
      predecessorSlugs: ['p4-tile-balcony'],
      dayFractionStart: 0.2,
      dayFractionEnd: 0.9,
    },
    {
      slug: 'p5-doors-hardware',
      phaseId: 'phase-5',
      categoryId: 'hardware',
      section: 'Doors & Digital Locks',
      sectionPt: 'Portas e Fechadura Eletrônica',
      roomId: livingId,
      taskName: {
        en: 'Internal Doors Finish, Digital Smart Lock & Door Hardware',
        pt: 'Portas Internas, Fechadura Eletrônica Digital e Ferragens',
      },
      scope: {
        en: 'Adjust/enamel internal doors, install biometric/PIN smart lock (Intelbras/Yale) on main entrance door, handles, hinges, and magnetic door stops.',
        pt: 'Ajuste/pintura das portas internas, instalação de fechadura digital biométrica/senha na porta de entrada, maçanetas e batedores.',
      },
      contractorName: 'Carpinteiro / Chaveiro Técnico',
      estimatedBudget: isCompact ? 2400 : 3200,
      priority: 'high',
      predecessorSlugs: ['p4-skirting'],
      dayFractionStart: 0.35,
      dayFractionEnd: 1.0,
    }
  );

  bedrooms.forEach((bed, idx) => {
    drafts.push({
      slug: `p5-paint-bed-${idx + 1}`,
      phaseId: 'phase-5',
      categoryId: 'bedroom-finishes',
      section: 'Painting & Wall Prep',
      sectionPt: 'Pintura Base e Emassamento',
      roomId: bed.id,
      taskName: {
        en: `Wall Skimming, Primer & 1st Paint Coat — ${bed.name}`,
        pt: `Massa Corrida, Selador e 1ª Demão — ${bed.namePt}`,
      },
      scope: {
        en: `Skim coat, sand, prime, and apply first finish coat to walls and gypsum ceiling in ${bed.name}.`,
        pt: `Emassamento, lixamento, selador e 1ª demão de pintura nas paredes e teto do ${bed.namePt}.`,
      },
      contractorName: 'Pintor Profissional',
      estimatedBudget: 1250,
      priority: 'high',
      predecessorSlugs: [`p4-floor-bed-${idx + 1}`],
      dayFractionStart: 0.1,
      dayFractionEnd: 0.75,
    });
  });

  bathrooms.forEach((bath, idx) => {
    drafts.push({
      slug: `p5-shower-box-${idx + 1}`,
      phaseId: 'phase-5',
      categoryId: 'bathroom-ffe',
      section: 'Bathroom Glass (Vidraçaria)',
      sectionPt: 'Box e Vidros de Banheiro',
      roomId: bath.id,
      taskName: {
        en: `Tempered Glass Shower Enclosure (Box 8mm) — ${bath.name}`,
        pt: `Box de Vidro Temperado 8mm — ${bath.namePt}`,
      },
      scope: {
        en: `Measure and install 8mm tempered glass shower enclosure (Box Blindex / Elegance) with anodized aluminum/black track and silicone sealing in ${bath.name}.`,
        pt: `Medição e instalação de box de vidro temperado 8mm (Blindex / Elegance) com vedação completa no ${bath.namePt}.`,
      },
      contractorName: 'Vidraçaria',
      estimatedBudget: 1650,
      priority: 'high',
      leadTime: '7–10 days',
      predecessorSlugs: [`p4-stone-bath-${idx + 1}`],
      dayFractionStart: 0.3,
      dayFractionEnd: 0.95,
    });
  });

  // =========================================================================
  // PHASE 6: Custom Joinery (Marcenaria) & Second Fix (Split per room)
  // =========================================================================
  drafts.push(
    {
      slug: 'p6-joinery-kitchen',
      phaseId: 'phase-6',
      categoryId: 'kitchen-ffe',
      section: 'Custom Joinery (Marcenaria)',
      sectionPt: 'Marcenaria Planejada',
      roomId: kitchenId,
      taskName: {
        en: 'Custom Kitchen Cabinetry (Marcenaria Planejada)',
        pt: 'Marcenaria Planejada — Armários da Cozinha',
      },
      scope: {
        en: 'Install custom upper/lower kitchen cabinets, oven/microwave tower, pantry pull-outs, soft-close slides, and moisture-resistant MDF Ultra under sink.',
        pt: 'Montagem de armários inferiores/superiores, torre quente, gavetões com amortecimento e MDF Ultra resistente à umidade na Cozinha.',
      },
      contractorName: 'Marcenaria Planejada',
      estimatedBudget: isCompact ? 10800 : 14500,
      priority: 'critical',
      isCritical: true,
      leadTime: '30–40 days',
      predecessorSlugs: ['p4-joinery-measure', 'p5-paint-living'],
      dayFractionStart: 0,
      dayFractionEnd: 0.55,
    },
    {
      slug: 'p6-joinery-as',
      phaseId: 'phase-6',
      categoryId: 'kitchen-ffe',
      section: 'Custom Joinery (Marcenaria)',
      sectionPt: 'Marcenaria Planejada',
      roomId: serviceAreaId,
      taskName: {
        en: 'Custom Laundry & Utility Cabinetry — Service Area (A.S.)',
        pt: 'Marcenaria Planejada — Armário Área de Serviço (MDF Naval)',
      },
      scope: {
        en: 'Install moisture-resistant utility cabinet, broom closet, and gas heater concealment louvre cabinet in Service Area.',
        pt: 'Montagem de armário de lavanderia, vassoureiro e fechamento ventilado do aquecedor em MDF resistente à umidade na A.S.',
      },
      contractorName: 'Marcenaria Planejada',
      estimatedBudget: isCompact ? 2700 : 4000,
      priority: 'high',
      predecessorSlugs: ['p4-joinery-measure'],
      dayFractionStart: 0.1,
      dayFractionEnd: 0.55,
    },
    {
      slug: 'p6-joinery-living',
      phaseId: 'phase-6',
      categoryId: 'living-furniture',
      section: 'Custom Joinery (Marcenaria)',
      sectionPt: 'Marcenaria Planejada',
      roomId: livingId,
      taskName: {
        en: 'Custom TV Wall Panel & Floating Credenza — Living Room',
        pt: 'Painel de TV Ripado e Rack Planejado — Sala de Estar',
      },
      scope: {
        en: 'Install bespoke MDF TV wall panel with concealed cable chase and floating media credenza in Living Room.',
        pt: 'Montagem de painel de TV com passagem oculta de cabos e rack suspenso sob medida na Sala de Estar.',
      },
      contractorName: 'Marcenaria Planejada',
      estimatedBudget: isCompact ? 4200 : 5800,
      priority: 'high',
      predecessorSlugs: ['p4-joinery-measure', 'p5-paint-living'],
      dayFractionStart: 0.2,
      dayFractionEnd: 0.7,
    },
    {
      slug: 'p6-sink-kitchen-as',
      phaseId: 'phase-6',
      categoryId: 'kitchen-ffe',
      section: 'Kitchen & Laundry Plumbing Fixtures',
      sectionPt: 'Louças e Metais — Cozinha e A.S.',
      roomId: kitchenId,
      taskName: {
        en: 'Kitchen Sink, Mixer Tap, Laundry Tub & Water Purifier',
        pt: 'Cuba Gourmet, Misturador, Tanque e Purificador de Água',
      },
      scope: {
        en: 'Install stainless steel sink, pull-out mixer faucet, laundry tub & tap, siphon traps, and under-sink/wall water filter.',
        pt: 'Instalação de cuba inox gourmet, torneira misturador, tanque e torneira na A.S., sifões e purificador de água.',
      },
      contractorName: 'Bombeiro Hidráulico',
      estimatedBudget: isCompact ? 2200 : 2600,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p6-joinery-kitchen'],
      dayFractionStart: 0.55,
      dayFractionEnd: 0.85,
    },
    {
      slug: 'p6-gas-heater',
      phaseId: 'phase-6',
      categoryId: 'kitchen-ffe',
      section: 'Gas & Hot Water',
      sectionPt: 'Aquecedor a Gás (GN)',
      roomId: serviceAreaId,
      taskName: {
        en: 'Digital Gas Water Heater Installation & Leak Test (Naturgy GN)',
        pt: 'Instalação de Aquecedor de Passagem a Gás (GN Naturgy)',
      },
      scope: {
        en: 'Supply and install digital natural-gas water heater (Rinnai/Lorenzetti), flexible connectors, exhaust chimney, and gas tightness test.',
        pt: 'Fornecimento e instalação de aquecedor digital a gás natural (Rinnai/Lorenzetti), flexíveis, chaminé e teste de estanqueidade.',
      },
      contractorName: 'Instalador de Gás Credenciado',
      estimatedBudget: isCompact ? 2400 : 2800,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p2-gas', 'p6-joinery-as'],
      dayFractionStart: 0.55,
      dayFractionEnd: 0.85,
    },
    {
      slug: 'p6-ac-unit-living',
      phaseId: 'phase-6',
      categoryId: 'build',
      section: 'HVAC / Split AC Units',
      sectionPt: 'Instalação de Ar-Condicionado',
      roomId: livingId,
      taskName: {
        en: 'Inverter Split AC Unit Supply & Install — Living Room',
        pt: 'Fornecimento e Instalação de Ar-Condicionado Inverter — Sala',
      },
      scope: {
        en: 'Supply and mount Inverter Split AC evaporator & condenser (12.000–18.000 BTUs), perform vacuum test, and commission unit.',
        pt: 'Fornecimento e instalação de aparelho Split Inverter (12.000–18.000 BTUs) na Sala, com vácuo, pressurização e partida.',
      },
      contractorName: 'Técnico de Refrigeração / AC',
      estimatedBudget: isCompact ? 3200 : 3600,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p2-ac-living', 'p5-paint-living'],
      dayFractionStart: 0.45,
      dayFractionEnd: 0.85,
    },
    {
      slug: 'p6-lighting-arch',
      phaseId: 'phase-6',
      categoryId: 'lighting',
      section: 'Architectural Lighting',
      sectionPt: 'Iluminação Arquitetônica',
      roomId: livingId,
      taskName: {
        en: 'Architectural Lighting — Recessed Spots, LED Profiles & Kitchen Strips',
        pt: 'Iluminação Embutida — Spots, Perfis de LED e Fita sob Armário',
      },
      scope: {
        en: 'Supply and install recessed LED spots, aluminum linear LED profiles, drivers, and under-cabinet kitchen worktop strip lighting.',
        pt: 'Fornecimento e instalação de spots de embutir, perfis de LED lineares, fontes/drivers e fita LED sob armários da cozinha.',
      },
      contractorName: 'Eletricista de Acabamento',
      estimatedBudget: isCompact ? 3000 : 4200,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p5-paint-living', 'p6-joinery-kitchen'],
      dayFractionStart: 0.6,
      dayFractionEnd: 0.95,
    },
    {
      slug: 'p6-outlets-switches',
      phaseId: 'phase-6',
      categoryId: 'lighting',
      section: 'Electrical Second Fix',
      sectionPt: 'Acabamento Elétrico',
      taskName: {
        en: 'Switches, 10A/20A Sockets, USB-C Outlets & Faceplates',
        pt: 'Tomadas 10A/20A, Interruptores, USB-C e Espelhos',
      },
      scope: {
        en: 'Terminate and mount all electrical outlets, bedside USB-C chargers, switches, dimmers, and finishing plates across all rooms.',
        pt: 'Instalação final de todas as tomadas, pontos USB-C, interruptores, dimmers e espelhos de acabamento em todos os cômodos.',
      },
      contractorName: 'Eletricista de Acabamento',
      estimatedBudget: isCompact ? 1600 : 2200,
      priority: 'high',
      predecessorSlugs: ['p5-paint-living', 'p6-joinery-living'],
      dayFractionStart: 0.65,
      dayFractionEnd: 1.0,
    }
  );

  bathrooms.forEach((bath, idx) => {
    const joinerySlug = `p6-joinery-bath-${idx + 1}`;
    drafts.push(
      {
        slug: joinerySlug,
        phaseId: 'phase-6',
        categoryId: 'bathroom-ffe',
        section: 'Bathroom Joinery & Mirrors',
        sectionPt: 'Gabinetes e Espelhos',
        roomId: bath.id,
        taskName: {
          en: `Custom Vanity Cabinet & Backlit Mirror — ${bath.name}`,
          pt: `Gabinete Planejado e Espelho com LED — ${bath.namePt}`,
        },
        scope: {
          en: `Install moisture-resistant vanity cabinet under stone counter and custom backlit LED mirror in ${bath.name}.`,
          pt: `Montagem de gabinete planejado resistente à umidade e espelho lapidado com LED no ${bath.namePt}.`,
        },
        contractorName: 'Marcenaria Planejada / Vidraçaria',
        estimatedBudget: 2300,
        priority: 'high',
        predecessorSlugs: ['p4-joinery-measure', `p4-stone-bath-${idx + 1}`],
        dayFractionStart: 0.15,
        dayFractionEnd: 0.6,
      },
      {
        slug: `p6-sanitary-bath-${idx + 1}`,
        phaseId: 'phase-6',
        categoryId: 'bathroom-ffe',
        section: 'Sanitaryware & Brassware',
        sectionPt: 'Louças e Metais Sanitários',
        roomId: bath.id,
        taskName: {
          en: `Sanitaryware, Taps, Shower & Accessories — ${bath.name}`,
          pt: `Louças, Metais, Chuveiro e Acessórios — ${bath.namePt}`,
        },
        scope: {
          en: `Install toilet with coupled cistern, sink mixer, gas-fed shower head, hygienic hand sprayer (ducha higiênica), valves, and towel/paper holders in ${bath.name}.`,
          pt: `Instalação de vaso sanitário com caixa acoplada, misturador, chuveiro a gás, ducha higiênica, acabamentos de registro e acessórios no ${bath.namePt}.`,
        },
        contractorName: 'Bombeiro Hidráulico',
        estimatedBudget: 2500,
        priority: 'critical',
        isCritical: true,
        predecessorSlugs: [joinerySlug, `p5-shower-box-${idx + 1}`],
        dayFractionStart: 0.55,
        dayFractionEnd: 0.95,
      }
    );
  });

  bedrooms.forEach((bed, idx) => {
    drafts.push(
      {
        slug: `p6-joinery-bed-${idx + 1}`,
        phaseId: 'phase-6',
        categoryId: 'bedroom-furniture',
        section: 'Custom Joinery (Marcenaria)',
        sectionPt: 'Marcenaria Planejada',
        roomId: bed.id,
        taskName: {
          en: `Custom Wardrobe & Headboard Panel — ${bed.name}`,
          pt: `Armário Planejado e Painel Cabeceira — ${bed.namePt}`,
        },
        scope: {
          en: `Install floor-to-ceiling fitted wardrobe with drawers, hanging rails, and upholstered/MDF headboard panel in ${bed.name}.`,
          pt: `Montagem de guarda-roupa planejado piso-teto com gaveteiros e painel cabeceira sob medida no ${bed.namePt}.`,
        },
        contractorName: 'Marcenaria Planejada',
        estimatedBudget: idx === 0 ? 9500 : 7000,
        priority: 'critical',
        isCritical: true,
        leadTime: '30–40 days',
        predecessorSlugs: ['p4-joinery-measure', `p5-paint-bed-${idx + 1}`],
        dayFractionStart: 0.15,
        dayFractionEnd: 0.75,
      },
      {
        slug: `p6-ac-unit-bed-${idx + 1}`,
        phaseId: 'phase-6',
        categoryId: 'build',
        section: 'HVAC / Split AC Units',
        sectionPt: 'Instalação de Ar-Condicionado',
        roomId: bed.id,
        taskName: {
          en: `Inverter Split AC Unit Supply & Install — ${bed.name}`,
          pt: `Fornecimento e Instalação de Ar-Condicionado Inverter — ${bed.namePt}`,
        },
        scope: {
          en: `Supply, mount, vacuum-test, and commission 9.000–12.000 BTU Inverter Split AC unit in ${bed.name}.`,
          pt: `Fornecimento, montagem, vácuo e partida de Split Inverter (9.000–12.000 BTUs) no ${bed.namePt}.`,
        },
        contractorName: 'Técnico de Refrigeração / AC',
        estimatedBudget: 2950,
        priority: 'critical',
        isCritical: true,
        predecessorSlugs: [`p2-ac-bed-${idx + 1}`, `p5-paint-bed-${idx + 1}`],
        dayFractionStart: 0.5,
        dayFractionEnd: 0.9,
      }
    );
  });

  // =========================================================================
  // PHASE 7: Final Paint, Appliances & Turnkey Furnishing (FF&E)
  // =========================================================================
  drafts.push(
    {
      slug: 'p7-final-paint',
      phaseId: 'phase-7',
      categoryId: 'living-finishes',
      section: 'Final Paint & Touch-Ups',
      sectionPt: 'Pintura Final e Retoques',
      taskName: {
        en: 'Final Paint Coat & Post-Joinery Touch-Ups — Whole Apartment',
        pt: 'Pintura Final (2ª/3ª Demão) e Retoques Pós-Marcenaria',
      },
      scope: {
        en: 'Apply final acrylic finish coat across all rooms and touch up wall/ceiling junctions after joinery, AC, and lighting installation.',
        pt: 'Aplicação das demãos finais de tinta acrílica e retoques finos após montagem da marcenaria, ar-condicionado e iluminação.',
      },
      contractorName: 'Pintor Profissional',
      estimatedBudget: isCompact ? 1700 : 2400,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p6-joinery-kitchen', 'p6-joinery-living', 'p6-lighting-arch'],
      dayFractionStart: 0,
      dayFractionEnd: 0.35,
    },
    {
      slug: 'p7-lighting-decor',
      phaseId: 'phase-7',
      categoryId: 'lighting',
      section: 'Decorative Lighting',
      sectionPt: 'Iluminação Decorativa',
      roomId: livingId,
      taskName: {
        en: 'Decorative Lighting Fixtures (Dining Pendant, Sconces & Balcony)',
        pt: 'Instalação de Pendentes, Arandelas e Luminária de Varanda',
      },
      scope: {
        en: 'Install dining table pendant light, bedside reading sconces/pendants, and moisture-rated balcony wall/ceiling fixture.',
        pt: 'Instalação de pendente sobre mesa de jantar, arandelas/pendentes de cabeceira e luminária externa na varanda.',
      },
      contractorName: 'Eletricista de Acabamento',
      estimatedBudget: isCompact ? 1500 : 2200,
      priority: 'medium',
      predecessorSlugs: ['p7-final-paint'],
      dayFractionStart: 0.3,
      dayFractionEnd: 0.6,
    },
    {
      slug: 'p7-appliances-kitchen',
      phaseId: 'phase-7',
      categoryId: 'kitchen-ffe',
      section: 'Kitchen Appliances',
      sectionPt: 'Eletrodomésticos Cozinha',
      roomId: kitchenId,
      taskName: {
        en: 'Kitchen Appliances (Fridge, GN Cooktop, Oven, Hood & Microwave)',
        pt: 'Eletrodomésticos Cozinha (Geladeira, Cooktop GN, Forno, Coifa, Micro-ondas)',
      },
      scope: {
        en: 'Deliver, fit, convert cooktop jets to Naturgy GN if required, and test frost-free refrigerator, cooktop, built-in oven, extractor hood, and microwave.',
        pt: 'Entrega, instalação, conversão do cooktop para Gás Natural (Naturgy) e teste de geladeira, forno embutido, coifa/depurador e micro-ondas.',
      },
      contractorName: 'Assistência Técnica Autorizada',
      estimatedBudget: isCompact ? 8500 : 10500,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p6-joinery-kitchen', 'p6-sink-kitchen-as'],
      dayFractionStart: 0.2,
      dayFractionEnd: 0.65,
    },
    {
      slug: 'p7-appliances-as',
      phaseId: 'phase-7',
      categoryId: 'kitchen-ffe',
      section: 'Laundry Appliances',
      sectionPt: 'Eletrodomésticos Lavanderia',
      roomId: serviceAreaId,
      taskName: {
        en: 'Washer-Dryer Supply & Hookup — Service Area (A.S.)',
        pt: 'Fornecimento e Instalação de Lava e Seca — Área de Serviço',
      },
      scope: {
        en: 'Deliver, level, connect cold water/drain/220V power, and run calibration cycle on front-load washer-dryer.',
        pt: 'Entrega, nivelamento, ligação hidráulica/220V e teste de ciclo da máquina lava e seca na Área de Serviço.',
      },
      contractorName: 'Fornecedor / Instalador',
      estimatedBudget: isCompact ? 3500 : 4000,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p6-joinery-as', 'p6-sink-kitchen-as'],
      dayFractionStart: 0.25,
      dayFractionEnd: 0.65,
    },
    {
      slug: 'p7-furniture-living',
      phaseId: 'phase-7',
      categoryId: 'living-furniture',
      section: 'Living & Dining Furniture',
      sectionPt: 'Mobiliário Sala e Jantar',
      roomId: livingId,
      taskName: {
        en: 'Living & Dining Loose Furniture (Sofa, Dining Table, Chairs & Rug)',
        pt: 'Mobiliário Solto — Sofá, Mesa de Jantar, Cadeiras e Tapete',
      },
      scope: {
        en: 'Deliver and assemble sofa, dining table with chairs, area rug, and coffee/side tables for turnkey living/dining space.',
        pt: 'Entrega e montagem de sofá, mesa de jantar com cadeiras, tapete e mesas de apoio na Sala de Estar/Jantar.',
      },
      contractorName: 'Loja de Mobiliário / Montador',
      estimatedBudget: isCompact ? 7200 : 10500,
      priority: 'high',
      predecessorSlugs: ['p7-final-paint'],
      dayFractionStart: 0.4,
      dayFractionEnd: 0.85,
    },
    {
      slug: 'p7-furniture-balcony',
      phaseId: 'phase-7',
      categoryId: 'living-furniture',
      section: 'Balcony Furniture',
      sectionPt: 'Mobiliário de Varanda',
      roomId: balconyId,
      taskName: {
        en: 'Balcony Bistro / Lounge Furniture Set',
        pt: 'Mobiliário de Varanda (Mesa Bistrô e Poltronas)',
      },
      scope: {
        en: 'Supply and arrange weather-resistant bistro table and balcony lounge chairs.',
        pt: 'Fornecimento e montagem de conjunto de mesa bistrô e poltronas/cadeiras para a Varanda.',
      },
      contractorName: 'Loja de Mobiliário',
      estimatedBudget: isCompact ? 1300 : 2000,
      priority: 'medium',
      predecessorSlugs: ['p5-balcony-glass', 'p7-final-paint'],
      dayFractionStart: 0.5,
      dayFractionEnd: 0.85,
    },
    {
      slug: 'p7-curtains-living-balcony',
      phaseId: 'phase-7',
      categoryId: 'living-furniture',
      section: 'Curtains & Blinds',
      sectionPt: 'Cortinas e Persianas',
      roomId: balconyId,
      taskName: {
        en: 'Living Room Voil Curtain & Balcony Solar Roller Blind',
        pt: 'Cortina Voil da Sala e Persiana Rolo Tela Solar na Varanda',
      },
      scope: {
        en: 'Measure and install recessed ceiling-track voil curtain in Living Room plus UV solar-screen roller blind on glazed Balcony.',
        pt: 'Instalação de cortina voil no cortineiro da Sala e persiana rolo tela solar (proteção UV) na Varanda.',
      },
      contractorName: 'Tapeçaria / Persianas',
      estimatedBudget: isCompact ? 2000 : 2600,
      priority: 'medium',
      predecessorSlugs: ['p5-balcony-glass', 'p7-final-paint'],
      dayFractionStart: 0.5,
      dayFractionEnd: 0.9,
    },
    {
      slug: 'p7-tv-wifi-decor',
      phaseId: 'phase-7',
      categoryId: 'living-furniture',
      section: 'Electronics, Wi-Fi & Styling',
      sectionPt: 'TVs, Wi-Fi e Enxoval/Decoração',
      roomId: livingId,
      taskName: {
        en: 'Smart TVs, Wall Mounts, Wi-Fi Mesh & Turnkey Linens/Decor',
        pt: 'Smart TVs, Suportes, Wi-Fi Mesh, Enxoval e Decoração',
      },
      scope: {
        en: 'Mount Smart TV(s), configure Wi-Fi router/mesh, place artwork, cushions, kitchenware, and bedding/bath linens for immediate occupancy.',
        pt: 'Instalação de Smart TV(s), roteador Wi-Fi Mesh, quadros, almofadas, utensílios de cozinha e enxoval cama/banho.',
      },
      contractorName: 'Instalador / Decoração',
      estimatedBudget: isCompact ? 3800 : 5500,
      priority: 'medium',
      predecessorSlugs: ['p6-joinery-living', 'p7-furniture-living'],
      dayFractionStart: 0.65,
      dayFractionEnd: 1.0,
    }
  );

  bedrooms.forEach((bed, idx) => {
    drafts.push(
      {
        slug: `p7-furniture-bed-${idx + 1}`,
        phaseId: 'phase-7',
        categoryId: 'bedroom-furniture',
        section: 'Bedroom Loose Furniture',
        sectionPt: 'Mobiliário dos Quartos',
        roomId: bed.id,
        taskName: {
          en: `Bed Base, Mattress & Nightstands — ${bed.name}`,
          pt: `Cama Box, Colchão e Mesas de Cabeceira — ${bed.namePt}`,
        },
        scope: {
          en: `Deliver and set up bed base (cama box/baú), mattress, nightstands, and study desk if needed in ${bed.name}.`,
          pt: `Entrega e montagem de cama box/baú, colchão e mesas de cabeceira no ${bed.namePt}.`,
        },
        contractorName: 'Loja de Mobiliário / Montador',
        estimatedBudget: idx === 0 ? 4800 : 3700,
        priority: 'high',
        predecessorSlugs: [`p6-joinery-bed-${idx + 1}`, 'p7-final-paint'],
        dayFractionStart: 0.4,
        dayFractionEnd: 0.85,
      },
      {
        slug: `p7-curtains-bed-${idx + 1}`,
        phaseId: 'phase-7',
        categoryId: 'bedroom-furniture',
        section: 'Curtains & Blinds',
        sectionPt: 'Cortinas e Persianas',
        roomId: bed.id,
        taskName: {
          en: `Blackout & Voil Curtains — ${bed.name}`,
          pt: `Cortina Blackout e Voil no Cortineiro — ${bed.namePt}`,
        },
        scope: {
          en: `Measure and install double-track blackout + voil curtains in the recessed ceiling pelmet of ${bed.name}.`,
          pt: `Instalação de cortina dupla (blackout + voil) no cortineiro do ${bed.namePt}.`,
        },
        contractorName: 'Tapeçaria / Persianas',
        estimatedBudget: 1150,
        priority: 'medium',
        predecessorSlugs: ['p7-final-paint'],
        dayFractionStart: 0.55,
        dayFractionEnd: 0.9,
      }
    );
  });

  // =========================================================================
  // PHASE 8: Deep Clean, Commissioning & Turnkey Handover
  // =========================================================================
  drafts.push(
    {
      slug: 'p8-deep-clean',
      phaseId: 'phase-8',
      categoryId: 'build',
      section: 'Post-Construction Cleaning',
      sectionPt: 'Limpeza Pós-Obra',
      taskName: {
        en: 'Post-Construction Specialized Deep Clean (Limpeza Pós-Obra)',
        pt: 'Limpeza Fina Pós-Obra Especializada',
      },
      scope: {
        en: 'Professional removal of grout haze, paint specks, silicone residue, glass curtain/window cleaning, and cabinet interior sanitization.',
        pt: 'Limpeza técnica especializada removendo respingos de rejunte/tinta, vidros, trilhos da varanda e higienização interna dos armários.',
      },
      contractorName: 'Empresa de Limpeza Pós-Obra',
      estimatedBudget: isCompact ? 1000 : 1400,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p7-final-paint', 'p7-appliances-kitchen', 'p7-furniture-living'],
      dayFractionStart: 0,
      dayFractionEnd: 0.45,
    },
    {
      slug: 'p8-commissioning',
      phaseId: 'phase-8',
      categoryId: 'build',
      section: 'Commissioning & Testing',
      sectionPt: 'Comissionamento e Testes',
      taskName: {
        en: 'Full Systems Commissioning (Electrical, Naturgy Gas, Water & AC)',
        pt: 'Comissionamento Geral (Elétrica, Gás Naturgy, Hidráulica e AC)',
      },
      scope: {
        en: 'Load-test all 127V/220V circuits and DR breaker, test Naturgy gas heater hot-water flow across all baths, run all AC units, and check drains.',
        pt: 'Teste de carga elétrica e disjuntor DR, verificação de vazão/temperatura do aquecedor a gás, teste simultâneo de AC e drenagem.',
      },
      contractorName: 'Engenheiro / Responsável Técnico',
      estimatedBudget: isCompact ? 700 : 900,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p8-deep-clean', 'p6-gas-heater', 'p6-ac-unit-living'],
      dayFractionStart: 0.4,
      dayFractionEnd: 0.75,
    },
    {
      slug: 'p8-handover',
      phaseId: 'phase-8',
      categoryId: 'build',
      section: 'Handover & Closure',
      sectionPt: 'Entrega e Encerramento',
      taskName: {
        en: 'Final Walkthrough, Snag Closure & Warranties / As-Built Dossier',
        pt: 'Vistoria Final, Encerramento no Condomínio e Dossiê de Garantias',
      },
      scope: {
        en: 'Resolve punch-list items, compile all NFs, equipment warranties, ART/RRT, as-built plumbing/electrical photos, and formally close works permit with Síndico.',
        pt: 'Correção de pendências finais, entrega do dossiê de notas fiscais/garantias/fotos as-built e baixa do Plano de Reforma junto ao condomínio.',
      },
      contractorName: 'Arquiteto / Gerente de Obra',
      estimatedBudget: isCompact ? 500 : 600,
      priority: 'critical',
      isCritical: true,
      predecessorSlugs: ['p8-commissioning'],
      dayFractionStart: 0.7,
      dayFractionEnd: 1.0,
    }
  );

  // Build deterministic IDs & resolve predecessor/successor links
  const slugToId = new Map<string, string>();
  for (const d of drafts) {
    slugToId.set(d.slug, `rio-${property.id}-${d.slug}`);
  }

  const successorMap = new Map<string, string[]>();
  for (const d of drafts) {
    const taskId = slugToId.get(d.slug)!;
    for (const predSlug of d.predecessorSlugs || []) {
      const predId = slugToId.get(predSlug);
      if (predId) {
        const list = successorMap.get(predId) || [];
        list.push(taskId);
        successorMap.set(predId, list);
      }
    }
  }

  return drafts.map((d) => {
    const id = slugToId.get(d.slug)!;
    const sched = schedules[d.phaseId] || schedules['phase-1'];
    const fracStart = d.dayFractionStart ?? 0;
    const fracEnd = d.dayFractionEnd ?? 1;
    const taskStartOffset = sched.startOffsetDays + Math.floor(sched.durationDays * fracStart);
    const taskEndOffset = Math.max(
      taskStartOffset + 1,
      sched.startOffsetDays + Math.ceil(sched.durationDays * fracEnd)
    );

    const predecessorIds = (d.predecessorSlugs || [])
      .map((s) => slugToId.get(s))
      .filter((v): v is string => Boolean(v));
    const successorIds = successorMap.get(id) || [];

    return {
      id,
      propertyId: property.id,
      roomId: d.roomId,
      phaseId: d.phaseId,
      categoryId: d.categoryId,
      section: d.section,
      sectionPt: d.sectionPt,
      taskName: d.taskName,
      scope: d.scope,
      contractorName: d.contractorName,
      estimatedBudget: d.estimatedBudget,
      actualCost: 0,
      status: 'Not Started',
      leadTime: d.leadTime,
      externalUrls: [],
      attachments: [],
      startDate: addDaysIso(baseMs, taskStartOffset),
      targetDate: addDaysIso(baseMs, taskEndOffset),
      startOffsetDays: taskStartOffset,
      durationDays: Math.max(1, taskEndOffset - taskStartOffset),
      priority: d.priority,
      isCritical: Boolean(d.isCritical),
      predecessorIds,
      successorIds,
    };
  });
}

/**
 * Generates the 8-phase Rio de Janeiro New-Build Apartment Interior Fit-Out Project Plan.
 */
export function generateRioNewBuildProjectPlan(
  property: Property,
  tasks: Task[],
  customStartDate?: string
): ProjectPlan {
  const { startDateStr, totalEstimatedWeeks, targetCompletionDate, schedules } =
    computeRioPhaseSchedules(property, customStartDate);

  const mapTaskIds = (phaseId: string): string[] =>
    tasks.filter((t) => t.phaseId === phaseId).map((t) => t.id);

  const phaseDefs: Omit<
    ProjectPlanPhase,
    'startWeek' | 'endWeek' | 'durationWeeks' | 'startDate' | 'endDate' | 'taskIds'
  >[] = [
    {
      id: 'phase-1',
      phaseNumber: 1,
      name: 'Handover, Compliance (ART/RRT) & Executive Design',
      namePt: 'Vistoria, Legalização (ART/RRT) e Projetos Executivos',
      description:
        'Developer handover snagging, utility activations (Light, Naturgy, Águas do Rio), executive drawings respecting alvenaria estrutural, and NBR 16.280 condominium works approval.',
      descriptionPt:
        'Vistoria de entrega com a construtora, ligação de concessionárias (Light, Naturgy, Águas do Rio), projeto executivo para alvenaria estrutural e aprovação de ART/RRT no condomínio.',
      trades: ['Architect (CAU-RJ)', 'Structural / Site Engineer', 'Condominium Admin'],
      tradesPt: ['Arquiteto (CAU-RJ)', 'Engenheiro (CREA-RJ)', 'Administração do Condomínio'],
      status: 'pending',
      milestone: 'Keys Handed Over, Snags Logged & Condominium ART/RRT Approved',
      milestonePt: 'Chaves Entregues, Vistoria Concluída e ART/RRT Aprovada pelo Síndico',
      dependencies: [],
    },
    {
      id: 'phase-2',
      phaseNumber: 2,
      name: 'Site Protection & MEP / Split AC Rough-In',
      namePt: 'Proteção, Elétrica, Hidráulica, Gás e Infra de Ar-Condicionado',
      description:
        'Electrical panel (127V/220V) upgrades, plumbing and drain adjustments, Naturgy piped gas routing, and Split AC copper & drain lines.',
      descriptionPt:
        'Adequação do quadro elétrico (127V/220V), pontos hidráulicos e esgoto, gás encanado (Naturgy) e infraestrutura de cobre/dreno para ar-condicionado Split.',
      trades: ['Certified Electrician', 'Plumber', 'Gas Specialist (Naturgy)', 'HVAC Technician'],
      tradesPt: ['Eletricista Predial', 'Bombeiro Hidráulico', 'Instalador de Gás', 'Técnico de AC'],
      status: 'pending',
      milestone: 'All Electrical, Plumbing, Gas & AC Copper Lines Tested',
      milestonePt: 'Redes Elétricas, Hidráulicas, Gás e Cobre de AC Testadas',
      dependencies: ['phase-1'],
    },
    {
      id: 'phase-3',
      phaseNumber: 3,
      name: 'Gypsum Ceilings, Waterproofing & Screed (Contrapiso)',
      namePt: 'Forro de Gesso, Impermeabilização e Contrapiso',
      description:
        'Wet-area flexible waterproofing with 72h flood tests, raw subfloor leveling (contrapiso), and drywall ceilings with shadow gaps and curtain pelmets.',
      descriptionPt:
        'Impermeabilização de banheiros/cozinha/varanda com teste de 72h, regularização de contrapiso e execução de forros de gesso com tabica e cortineiros.',
      trades: ['Waterproofing Specialist', 'General Builder', 'Drywall / Gypsum Crew'],
      tradesPt: ['Impermeabilizador', 'Pedreiro / Empreiteiro', 'Gesseiro Especializado'],
      status: 'pending',
      milestone: '72h Waterproofing Flood Test Passed & Ceilings Closed',
      milestonePt: 'Teste de Estanqueidade 72h Aprovado e Forros Concluídos',
      dependencies: ['phase-2'],
    },
    {
      id: 'phase-4',
      phaseNumber: 4,
      name: 'Tiling, Flooring, Skirting & Stonework (Marmoraria)',
      namePt: 'Porcelanatos, Pisos, Rodapés e Marmoraria',
      description:
        'Rectified porcelain tiling, bedroom vinyl/laminate flooring, polystyrene skirting boards, quartz/granite countertops, sculpted vanities, and final joinery laser measurement.',
      descriptionPt:
        'Assentamento de porcelanatos, piso vinílico/laminado nos quartos, rodapés de poliestireno, bancadas e nichos em pedra e medição fina da marcenaria.',
      trades: ['Master Tiler', 'Vinyl Floor Fitter', 'Stone Fabricator (Marmoraria)'],
      tradesPt: ['Azulejista', 'Instalador de Piso Vinílico', 'Marmoraria'],
      status: 'pending',
      milestone: 'Floors & Stonework Complete; Final Joinery Measurement Signed Off',
      milestonePt: 'Pisos e Marmoraria Concluídos; Medição Fina da Marcenaria Liberada',
      dependencies: ['phase-3'],
    },
    {
      id: 'phase-5',
      phaseNumber: 5,
      name: 'Base Paint, Balcony Glass Curtain & Shower Enclosures',
      namePt: 'Pintura Base, Envidraçamento de Varanda e Box de Vidro',
      description:
        'Wall skimming, primer and 1st paint coat, retractable balcony glass curtain (cortina de vidro), 8mm tempered glass shower boxes, and digital entrance lock.',
      descriptionPt:
        'Massa corrida, selador e 1ª demão de pintura, fechamento de varanda com cortina de vidro, box temperado nos banheiros e fechadura eletrônica.',
      trades: ['Painter', 'Glazing Specialist (Vidraçaria)', 'Door & Lock Technician'],
      tradesPt: ['Pintor Profissional', 'Vidraçaria', 'Carpinteiro / Chaveiro Técnico'],
      status: 'pending',
      milestone: 'Base Paint Dried, Balcony Glazed & Shower Enclosures Sealed',
      milestonePt: 'Pintura Base Seca, Varanda Envidraçada e Box Instalados',
      dependencies: ['phase-4'],
    },
    {
      id: 'phase-6',
      phaseNumber: 6,
      name: 'Custom Joinery (Marcenaria) & Second Fix MEP',
      namePt: 'Marcenaria Planejada, Louças, Metais, AC e Iluminação',
      description:
        'Installation of kitchen, laundry, bathroom, living, and bedroom cabinetry, sanitaryware & mixer taps, Naturgy gas water heater, Inverter Split AC units, recessed lighting, and sockets.',
      descriptionPt:
        'Montagem da marcenaria planejada completa, louças e metais sanitários, aquecedor a gás (Naturgy), equipamentos de ar-condicionado Inverter, spots/perfis LED e tomadas.',
      trades: ['Cabinetmakers (Marcenaria)', 'Finish Plumber', 'HVAC Installer', 'Finish Electrician'],
      tradesPt: ['Marcenaria Planejada', 'Bombeiro Hidráulico', 'Técnico de AC', 'Eletricista'],
      status: 'pending',
      milestone: 'All Joinery Fitted; Water, Gas Heater, AC & Lighting Live',
      milestonePt: 'Marcenaria Montada; Água Quente, Gás, AC e Iluminação Operacionais',
      dependencies: ['phase-4', 'phase-5'],
    },
    {
      id: 'phase-7',
      phaseNumber: 7,
      name: 'Final Paint, Appliances, Curtains & Turnkey Furnishing',
      namePt: 'Pintura Final, Eletrodomésticos, Cortinas e Mobiliário',
      description:
        'Final paint finish coats and touch-ups, decorative lighting, kitchen & laundry appliances (GN cooktop conversion), loose furniture, blackout/solar blinds, TVs, Wi-Fi, and linens.',
      descriptionPt:
        'Demãos finais de pintura e retoques, iluminação decorativa, eletrodomésticos (cooktop GN), mobiliário solto, cortinas/persianas, TVs, Wi-Fi e enxoval.',
      trades: ['Painter', 'Appliance Technician', 'Furniture Delivery', 'Curtain & Blind Installer'],
      tradesPt: ['Pintor', 'Assistência Técnica', 'Montadores de Móveis', 'Tapeçaria / Persianas'],
      status: 'pending',
      milestone: 'Apartment Fully Furnished, Equipped & Styled',
      milestonePt: 'Apartamento Totalmente Mobiliado, Equipado e Decorado',
      dependencies: ['phase-6'],
    },
    {
      id: 'phase-8',
      phaseNumber: 8,
      name: 'Deep Clean, Commissioning & Turnkey Handover',
      namePt: 'Limpeza Pós-Obra, Comissionamento e Entrega',
      description:
        'Specialized post-construction deep clean, electrical/gas/water/AC commissioning load tests, punch-list closure, warranties dossier, and condominium works closure.',
      descriptionPt:
        'Limpeza fina pós-obra especializada, testes de carga elétrica/gás/hidráulica/AC, encerramento de pendências, dossiê de garantias e baixa no condomínio.',
      trades: ['Post-Construction Cleaning Crew', 'Commissioning Engineer', 'Project Manager'],
      tradesPt: ['Limpeza Pós-Obra', 'Engenheiro Responsável', 'Gerente de Obra'],
      status: 'pending',
      milestone: 'Zero-Defect Turnkey Apartment Ready for Occupancy',
      milestonePt: 'Apartamento Pronto para Morar / Locação com Dossiê Completo',
      dependencies: ['phase-7'],
    },
  ];

  const phases: ProjectPlanPhase[] = phaseDefs.map((def) => {
    const sched = schedules[def.id];
    return {
      ...def,
      startWeek: sched.startWeek,
      endWeek: sched.endWeek,
      durationWeeks: sched.durationWeeks,
      startDate: sched.startDate,
      endDate: sched.endDate,
      taskIds: mapTaskIds(def.id),
    };
  });

  return {
    id: `plan-${property.id}`,
    propertyId: property.id,
    title: `${property.projectName} — Rio New-Build Fit-Out Plan`,
    totalEstimatedWeeks,
    startDate: startDateStr,
    targetCompletionDate,
    totalSquareMeters: property.totalSize || 50,
    roomCount: property.rooms?.length || 6,
    phases,
  };
}
