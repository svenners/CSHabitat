import { Property, Task, ProjectPlan, ProjectPlanPhase } from '../types';
import {
  isRioNewBuildProperty,
  generateRioNewBuildProjectPlan,
} from '../seed/rioNewBuildTemplate';

export function generateDefaultProjectPlan(
  property: Property,
  tasks: Task[],
  customStartDate?: string
): ProjectPlan {
  if (isRioNewBuildProperty(property)) {
    return generateRioNewBuildProjectPlan(property, tasks, customStartDate);
  }
  const propertySize = property.totalSize || 280;
  const roomCount = property.rooms?.length || 8;
  const hasFloorplan = Boolean(property.floorplanUrl);

  // Base duration factor in weeks based on property size
  let sizeFactor = 1.0;
  if (propertySize < 120) {
    sizeFactor = 0.75; // Smaller apartment
  } else if (propertySize <= 220) {
    sizeFactor = 0.95; // Medium house/duplex
  } else if (propertySize <= 350) {
    sizeFactor = 1.15; // Large villa
  } else {
    sizeFactor = 1.35; // Estate
  }

  // Room density adjustment (more rooms = more plumbing/finishing concurrency needed)
  const roomAdjustment = Math.max(0, (roomCount - 6) * 0.4);

  // Floorplan optimization: having detailed floorplan enables zone concurrency, reducing overall serial delay by ~10%
  const concurrencyBonus = hasFloorplan ? 0.9 : 1.0;

  // Base phase durations (in weeks)
  const rawPhaseDurations = [
    { num: 1, base: 2.0 },  // Preliminaries & Site Setup
    { num: 2, base: 2.5 },  // Demolition & Structural Openings
    { num: 3, base: 3.5 },  // Substructure & Groundworks
    { num: 4, base: 3.0 },  // Roof, Envelope & External Glazing
    { num: 5, base: 4.0 },  // First Fix (Plumbing, Electrical, HVAC)
    { num: 6, base: 3.5 },  // Drylining, Plastering & Waterproofing
    { num: 7, base: 4.5 },  // Finishes (Tiling, Flooring, Painting)
    { num: 8, base: 3.5 },  // Second Fix (Sanitaryware, Kitchen, Hardware)
    { num: 9, base: 2.5 },  // Lighting, FF&E & Furniture Placement
    { num: 10, base: 2.0 }, // Commissioning, Snagging & Handover
  ];

  // Calculate scaled phase durations
  const phaseDurations = rawPhaseDurations.map((p) => {
    let dur = p.base * sizeFactor * concurrencyBonus;
    if (p.num === 5 || p.num === 7 || p.num === 8) {
      dur += roomAdjustment * 0.3; // Extra plumbing/finishes for multiple rooms
    }
    return Math.max(1, Math.round(dur * 10) / 10);
  });

  const baseDate = customStartDate
    ? new Date(customStartDate)
    : property.startDate
    ? new Date(property.startDate)
    : new Date();

  // Project Start Date
  const startDateStr = baseDate.toISOString().split('T')[0];

  // Helper: map tasks to phase
  const mapTasksToPhase = (phaseNum: number): string[] => {
    return tasks
      .filter((t) => {
        const sec = (t.section || '').toLowerCase();
        const cat = (t.categoryId || '').toLowerCase();

        switch (phaseNum) {
          case 1:
            return sec.includes('prelim') || sec.includes('setup') || sec.includes('access') || sec.includes('waste');
          case 2:
            return sec.includes('demolit') || sec.includes('strip') || sec.includes('opening') || sec.includes('isolation');
          case 3:
            return sec.includes('ground') || sec.includes('foundat') || sec.includes('drainage');
          case 4:
            return sec.includes('roof') || sec.includes('envelope') || sec.includes('window') || sec.includes('door') && cat === 'build';
          case 5:
            return sec.includes('plumb') || sec.includes('electr') || sec.includes('ventilat') || sec.includes('mechanical');
          case 6:
            return sec.includes('partit') || sec.includes('plaster') || sec.includes('drylin') || sec.includes('tanking');
          case 7:
            return cat.includes('finishes') || sec.includes('floor') || sec.includes('tile') || sec.includes('paint') || sec.includes('decor');
          case 8:
            return (cat.includes('ffe') && !sec.includes('lighting')) || cat === 'hardware' || sec.includes('kitchen') || sec.includes('vanity') || sec.includes('sanitary');
          case 9:
            return cat === 'lighting' || cat.includes('furniture') || sec.includes('pendant') || sec.includes('chandelier') || sec.includes('sofa');
          case 10:
            return sec.includes('test') || sec.includes('handover') || sec.includes('snag') || sec.includes('clean') || sec.includes('certif');
          default:
            return false;
        }
      })
      .map((t) => t.id);
  };

  let currentWeekOffset = 0;
  const phases: ProjectPlanPhase[] = [
    {
      id: 'phase-1',
      phaseNumber: 1,
      name: 'Preliminaries, Protection & Site Welfare',
      namePt: 'Instalações Iniciais, Canteiro e Proteções',
      description: 'Site security, hoarding, welfare facilities, temporary electrics, and material logistics setup.',
      descriptionPt: 'Segurança do canteiro, tapumes, instalações sociais, eletricidade provisória e logística de materiais.',
      trades: ['General Builder', 'Site Supervisor', 'Waste Logistics'],
      tradesPt: ['Empreiteiro Geral', 'Encarregado de Obra', 'Gestão de Resíduos'],
      startWeek: 1,
      endWeek: Math.round(phaseDurations[0]),
      durationWeeks: phaseDurations[0],
      startDate: '',
      endDate: '',
      status: 'completed',
      milestone: 'Site Operational & Hoarding Certified',
      milestonePt: 'Canteiro Operacional e Licenças Validadas',
      dependencies: [],
      taskIds: mapTasksToPhase(1),
    },
    {
      id: 'phase-2',
      phaseNumber: 2,
      name: 'Demolition, Strip-Out & Structural Openings',
      namePt: 'Demolição, Remoções e Vãos Estruturais',
      description: 'Internal wall removal, bathroom/kitchen strip-out, structural steel beams installation, and service isolation.',
      descriptionPt: 'Remoção de paredes, desmonte de cozinha/banheiros, vigas de reforço metálico e corte de serviços.',
      trades: ['Demolition Contractors', 'Structural Engineer', 'Steel Erectors'],
      tradesPt: ['Equipa de Demolições', 'Engenheiro Estrutural', 'Serralharia Estrutural'],
      startWeek: 0,
      endWeek: 0,
      durationWeeks: phaseDurations[1],
      startDate: '',
      endDate: '',
      status: 'in_progress',
      milestone: 'Structural Sign-off & Clean Substrate',
      milestonePt: 'Aprovação Estrutural e Vistoria de Aberturas',
      dependencies: ['phase-1'],
      taskIds: mapTasksToPhase(2),
    },
    {
      id: 'phase-3',
      phaseNumber: 3,
      name: 'Substructure, Groundworks & Below-Slab Drainage',
      namePt: 'Subestrutura, Fundações e Drenagem Enterrada',
      description: 'Underpinning, trenching, DPM damp-proofing, ground floor insulation, and foul drainage connections.',
      descriptionPt: 'Sapatas, impermeabilização com tela DPM, isolamento térmico de piso e ramais de esgoto.',
      trades: ['Groundworkers', 'Drainage Engineers', 'Concreters'],
      tradesPt: ['Picheleiros de Esgotos', 'Equipa de Cofragens', 'Técnicos de Drenagem'],
      startWeek: 0,
      endWeek: 0,
      durationWeeks: phaseDurations[2],
      startDate: '',
      endDate: '',
      status: 'pending',
      milestone: 'Slab Poured & Drainage Air Tested',
      milestonePt: 'Laje Térrea Betonada e Ensaios de Fuga Aprovados',
      dependencies: ['phase-2'],
      taskIds: mapTasksToPhase(3),
    },
    {
      id: 'phase-4',
      phaseNumber: 4,
      name: 'Roof, External Envelope & Weatherproofing',
      namePt: 'Cobertura, Envoltória Externa e Caixilharia',
      description: 'Roofing felt, slates/tiles, gutters, dormers, and external high-performance windows/doors.',
      descriptionPt: 'Impermeabilização do telhado, rufos de chumbo, caleiras e instalação de caixilharia de corte térmico.',
      trades: ['Roofing Specialists', 'Glaziers', 'Facade Installers'],
      tradesPt: ['Telhadores', 'Caixilharias de Alumínio', 'Aplicadores de Fachada'],
      startWeek: 0,
      endWeek: 0,
      durationWeeks: phaseDurations[3],
      startDate: '',
      endDate: '',
      status: 'pending',
      milestone: 'Building Envelope 100% Watertight',
      milestonePt: 'Edifício Estanque à Água e Vento',
      dependencies: ['phase-2'],
      taskIds: mapTasksToPhase(4),
    },
    {
      id: 'phase-5',
      phaseNumber: 5,
      name: 'First Fix MEP Services (Plumbing, Electrics & HVAC)',
      namePt: '1ª Fase de Instalações Especiais (Águas, Eletricidade e AVAC)',
      description: 'Pipework rough-in, consumer units, underfloor heating loops, ventilation ducting, and smart cabling.',
      descriptionPt: 'Passagem de tubagens multicamada, esteiras elétricas, piso radiante, condutas de ar e redes estruturadas.',
      trades: ['Certified Electricians', 'Gas Safe Plumbers', 'HVAC Specialists'],
      tradesPt: ['Eletricistas Credenciados', 'Canalizadores', 'Técnicos de Climatização'],
      startWeek: 0,
      endWeek: 0,
      durationWeeks: phaseDurations[4],
      startDate: '',
      endDate: '',
      status: 'pending',
      milestone: 'First Fix MEP Pressure Tested & Inspected',
      milestonePt: 'Ensaios de Pressão e Vistoria Elétrica Concluídos',
      dependencies: ['phase-3', 'phase-4'],
      taskIds: mapTasksToPhase(5),
    },
    {
      id: 'phase-6',
      phaseNumber: 6,
      name: 'Internal Linings, Drylining & Plastering',
      namePt: 'Divisórias, Pladur e Estuque / Gesso',
      description: 'Acoustic partition studs, plasterboard ceiling fixing, wet-area tanking membranes, and skim plastering.',
      descriptionPt: 'Estruturas de gesso cartonado, sancas de teto, impermeabilização de zonas húmidas e estuque fino.',
      trades: ['Dryliners', 'Plasterers', 'Waterproofing Specialists'],
      tradesPt: ['Montadores de Pladur', 'Estucadores', 'Especialistas em Impermeabilização'],
      startWeek: 0,
      endWeek: 0,
      durationWeeks: phaseDurations[5],
      startDate: '',
      endDate: '',
      status: 'pending',
      milestone: 'Walls Dried & Moisture Level Verified',
      milestonePt: 'Paredes Prontas e Nível de Humidade Homologado',
      dependencies: ['phase-5'],
      taskIds: mapTasksToPhase(6),
    },
    {
      id: 'phase-7',
      phaseNumber: 7,
      name: 'Architectural Finishes (Tiling, Wood Flooring & Paint)',
      namePt: 'Acabamentos Arquitetónicos (Porcelanatos, Soalhos e Pinturas)',
      description: 'Subfloor leveling, large-format porcelain tiling, engineered oak floors, wall panelling, and prime/top coats.',
      descriptionPt: 'Betonilha autonivelante, assentamento de porcelanato retificado, soalho em carvalho e pinturas finais.',
      trades: ['Master Tilers', 'Floor Fitters', 'Decorative Painters'],
      tradesPt: ['Ladrilhadores', 'Assentadores de Pisos', 'Pintores Decorativos'],
      startWeek: 0,
      endWeek: 0,
      durationWeeks: phaseDurations[6],
      startDate: '',
      endDate: '',
      status: 'pending',
      milestone: 'Flooring Protected & Paint Finish Signed Off',
      milestonePt: 'Revestimentos Concluídos e Protegidos',
      dependencies: ['phase-6'],
      taskIds: mapTasksToPhase(7),
    },
    {
      id: 'phase-8',
      phaseNumber: 8,
      name: 'Second Fix, Kitchen Fitting & Sanitaryware',
      namePt: '2ª Fase de Instalações, Cozinha e Louças Sanitárias',
      description: 'Custom kitchen joinery, stone worktops, vanity units, toilets, showers, switches, and architectural door handles.',
      descriptionPt: 'Montagem de móveis de cozinha, tampos de pedra, louças sanitárias, torneiras, espelhos e puxadores.',
      trades: ['Cabinetmakers', 'Finish Plumbers', 'Finish Electricians'],
      tradesPt: ['Marceneiros de Cozinha', 'Canalizadores de Remates', 'Montadores Técnicos'],
      startWeek: 0,
      endWeek: 0,
      durationWeeks: phaseDurations[7],
      startDate: '',
      endDate: '',
      status: 'pending',
      milestone: 'Appliances Powered & Water Live',
      milestonePt: 'Eletrodomésticos Ligados e Redes em Carga',
      dependencies: ['phase-7'],
      taskIds: mapTasksToPhase(8),
    },
    {
      id: 'phase-9',
      phaseNumber: 9,
      name: 'Decorative Lighting, Bespoke FF&E & Styling',
      namePt: 'Iluminação Decorativa, Mobiliário e Decoração Final',
      description: 'Pendant light fittings, bespoke furniture delivery, dining tables, soft furnishings, and acoustic curtain tracks.',
      descriptionPt: 'Instalação de candeeiros decorativos, entrega de mobiliário de autor, sofás, cortinas e têxteis.',
      trades: ['Lighting Specialists', 'FF&E White-glove Installers', 'Interior Designers'],
      tradesPt: ['Instaladores de Iluminação', 'Transporte Especializado', 'Designers de Interiores'],
      startWeek: 0,
      endWeek: 0,
      durationWeeks: phaseDurations[8],
      startDate: '',
      endDate: '',
      status: 'pending',
      milestone: 'All Rooms Fully Furnished & Styled',
      milestonePt: 'Todas as Divisões Mobiladas e Equipadas',
      dependencies: ['phase-8'],
      taskIds: mapTasksToPhase(9),
    },
    {
      id: 'phase-10',
      phaseNumber: 10,
      name: 'Commissioning, Deep Clean, Snagging & Handover',
      namePt: 'Comissionamento, Limpeza de Obra, Snagging e Entrega',
      description: 'Boiler & AC balancing, Part P & Building Control certificates, post-construction deep clean, and zero-defect handover.',
      descriptionPt: 'Ensaios de caldeira/ar condicionado, emissão de certidões camarárias, limpeza final e entrega de chaves.',
      trades: ['Commissioning Engineers', 'Deep Cleaning Crew', 'Project Manager'],
      tradesPt: ['Engenheiros de Comissionamento', 'Equipa de Limpeza Fina', 'Diretor de Obra'],
      startWeek: 0,
      endWeek: 0,
      durationWeeks: phaseDurations[9],
      startDate: '',
      endDate: '',
      status: 'pending',
      milestone: 'Keys Handed to Client & Compliance Pack Issued',
      milestonePt: 'Entrega de Chaves e Dossier Técnico Homologado',
      dependencies: ['phase-9'],
      taskIds: mapTasksToPhase(10),
    },
  ];

  // Set sequential schedule dates and week numbers with realistic trade overlaps
  let accumulatedDays = 0;
  for (let i = 0; i < phases.length; i++) {
    const phase = phases[i];
    const durDays = Math.round(phase.durationWeeks * 7);

    // Overlap: phases 4 and 5 overlap by 20%, phases 7 and 8 overlap by 25%
    let overlapDays = 0;
    if (i === 4) overlapDays = Math.round(durDays * 0.2);
    if (i === 7) overlapDays = Math.round(durDays * 0.25);

    accumulatedDays -= overlapDays;
    const phaseStartDate = new Date(baseDate.getTime() + Math.max(0, accumulatedDays) * 86400000);
    const phaseEndDate = new Date(phaseStartDate.getTime() + durDays * 86400000);

    phase.startDate = phaseStartDate.toISOString().split('T')[0];
    phase.endDate = phaseEndDate.toISOString().split('T')[0];
    phase.startWeek = Math.max(1, Math.round(accumulatedDays / 7) + 1);
    phase.endWeek = Math.max(phase.startWeek + 1, Math.round((accumulatedDays + durDays) / 7));

    accumulatedDays += durDays;
  }

  const totalEstimatedWeeks = Math.round(accumulatedDays / 7);
  const completionDate = new Date(baseDate.getTime() + accumulatedDays * 86400000)
    .toISOString()
    .split('T')[0];

  return {
    id: `plan-${property.id}`,
    propertyId: property.id,
    title: `${property.projectName} Master Project Plan`,
    totalEstimatedWeeks,
    startDate: startDateStr,
    targetCompletionDate: completionDate,
    totalSquareMeters: propertySize,
    roomCount,
    phases,
  };
}

const MS_PER_DAY = 86400000;

function parseIsoDateUtc(dateStr: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec((dateStr || '').trim());
  if (m) {
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  const parsed = Date.parse(dateStr);
  return Number.isNaN(parsed) ? Date.now() : parsed;
}

function formatIsoDateUtc(ms: number): string {
  return new Date(ms).toISOString().split('T')[0];
}

/**
 * Recalculates phase numbers, week offsets, durations, and overall plan start/target dates
 * after any phase entry or date is edited, added, or removed.
 */
export function recalculatePlanTimeline(plan: ProjectPlan): ProjectPlan {
  if (!plan.phases || plan.phases.length === 0) {
    return {
      ...plan,
      totalEstimatedWeeks: 0,
    };
  }

  const normalizedRanges = plan.phases.map((phase) => {
    const startMs = parseIsoDateUtc(phase.startDate || plan.startDate);
    const rawEndMs = parseIsoDateUtc(phase.endDate || phase.startDate || plan.startDate);
    const endMs = Math.max(startMs, rawEndMs);
    return { startMs, endMs };
  });

  const minStartMs = Math.min(...normalizedRanges.map((r) => r.startMs));
  const maxEndMs = Math.max(...normalizedRanges.map((r) => r.endMs));

  const updatedPhases: ProjectPlanPhase[] = plan.phases.map((phase, idx) => {
    const { startMs, endMs } = normalizedRanges[idx];
    const durationDays = Math.max(1, Math.round((endMs - startMs) / MS_PER_DAY));
    const durationWeeks = Math.max(0.1, Math.round((durationDays / 7) * 10) / 10);
    const startWeek = Math.max(1, Math.floor((startMs - minStartMs) / (7 * MS_PER_DAY)) + 1);
    const endWeek = Math.max(startWeek, Math.ceil((endMs - minStartMs) / (7 * MS_PER_DAY)));

    return {
      ...phase,
      phaseNumber: idx + 1,
      startDate: formatIsoDateUtc(startMs),
      endDate: formatIsoDateUtc(endMs),
      durationWeeks,
      startWeek,
      endWeek,
    };
  });

  const totalDays = Math.max(1, Math.round((maxEndMs - minStartMs) / MS_PER_DAY));
  const totalEstimatedWeeks = Math.max(1, Math.round(totalDays / 7));

  return {
    ...plan,
    startDate: formatIsoDateUtc(minStartMs),
    targetCompletionDate: formatIsoDateUtc(maxEndMs),
    totalEstimatedWeeks,
    phases: updatedPhases,
  };
}

/**
 * Shifts the entire project plan and all phases by the delta between the current plan startDate
 * and the new startDate, preserving custom phase names, durations, and overlaps.
 */
export function shiftPlanStartDate(plan: ProjectPlan, newStartDate: string): ProjectPlan {
  if (!newStartDate) return plan;
  const currentStartMs = parseIsoDateUtc(plan.startDate);
  const nextStartMs = parseIsoDateUtc(newStartDate);
  const deltaMs = nextStartMs - currentStartMs;
  if (deltaMs === 0) return plan;

  const shiftedPhases = plan.phases.map((phase) => {
    const pStart = parseIsoDateUtc(phase.startDate || plan.startDate) + deltaMs;
    const pEnd = parseIsoDateUtc(phase.endDate || phase.startDate || plan.startDate) + deltaMs;
    return {
      ...phase,
      startDate: formatIsoDateUtc(pStart),
      endDate: formatIsoDateUtc(Math.max(pStart, pEnd)),
    };
  });

  return recalculatePlanTimeline({
    ...plan,
    startDate: formatIsoDateUtc(nextStartMs),
    phases: shiftedPhases,
  });
}
