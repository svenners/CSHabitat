import { Task, Category, Property } from '../types';

/**
 * Escapes a string value for CSV format according to RFC 4180
 */
export function escapeCsvCell(value: string | number | undefined | null): string {
  if (value === undefined || value === null) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generates an RFC 4180 compliant CSV string representing the renovation tasks
 */
export function generateTasksCsv(
  tasks: Task[],
  categories: Category[],
  property: Property,
  isPt = false
): string {
  const catMap = new Map<string, Category>();
  categories.forEach((c) => catMap.set(c.id, c));

  const headers = isPt
    ? [
        'Categoria',
        'Seção',
        'Nome da Tarefa',
        'Escopo / Detalhes',
        'Divisão / Cômodo',
        'Empreiteiro / Fornecedor',
        `Orçamento Previsto (${property.currencySymbol || '€'})`,
        `Custo Real (${property.currencySymbol || '€'})`,
        `Diferença (${property.currencySymbol || '€'})`,
        'Status',
        'Quantidade',
        'Preço Unitário',
        'Código do Produto',
        'Marca',
        'Acabamento',
        'Referência Desenho',
        'Prazo de Entrega',
        'Links Externos',
        'Qtd Anexos',
      ]
    : [
        'Category',
        'Section',
        'Task Name',
        'Scope / Details',
        'Room',
        'Contractor / Supplier',
        `Estimated Budget (${property.currencySymbol || '€'})`,
        `Actual Cost (${property.currencySymbol || '€'})`,
        `Variance (${property.currencySymbol || '€'})`,
        'Status',
        'Quantity',
        'Unit Price',
        'Product Code',
        'Brand',
        'Finish',
        'Drawing Reference',
        'Lead Time',
        'External Links',
        'Attachments Count',
      ];

  const rows: string[] = [headers.map(escapeCsvCell).join(',')];

  tasks.forEach((task) => {
    const cat = catMap.get(task.categoryId);
    const categoryName = cat ? (isPt ? cat.namePt : cat.name) : task.categoryId;
    const sectionName = isPt ? task.sectionPt || task.section : task.section;
    const taskName = isPt ? task.taskName.pt || task.taskName.en : task.taskName.en;
    const scope = isPt ? task.scope.pt || task.scope.en : task.scope.en;
    const variance = (task.estimatedBudget || 0) - (task.actualCost || 0);

    const roomObj = property.rooms?.find((r) => r.id === task.roomId);
    const roomName = roomObj ? (isPt ? roomObj.namePt : roomObj.name) : task.roomId || '';

    const row = [
      categoryName,
      sectionName,
      taskName,
      scope,
      roomName,
      task.contractorName || '',
      task.estimatedBudget || 0,
      task.actualCost || 0,
      variance,
      task.status || 'Not Started',
      task.quantity || 1,
      task.unitPrice || task.actualCost || 0,
      task.productCode || '',
      task.productBrand || '',
      task.finish || '',
      task.drawingRef || '',
      task.leadTime || '',
      (task.externalUrls || []).join('; '),
      (task.attachments || []).length,
    ];

    rows.push(row.map(escapeCsvCell).join(','));
  });

  return rows.join('\r\n');
}

/**
 * Downloads a CSV string to user's computer with UTF-8 BOM for perfect Excel compatibility
 */
export function downloadCsv(filename: string, csvContent: string): void {
  // Prepend \uFEFF BOM for Excel utf-8 recognition
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface ProjectBackupPackage {
  format: 'cshabitat-backup';
  version: '1.0';
  exportedAt: string;
  property: Property;
  tasks: Task[];
}

/**
 * Generates JSON backup data package
 */
export function generateProjectBackup(property: Property, tasks: Task[]): string {
  const payload: ProjectBackupPackage = {
    format: 'cshabitat-backup',
    version: '1.0',
    exportedAt: new Date().toISOString(),
    property,
    tasks,
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Downloads JSON content as a file
 */
export function downloadJson(filename: string, jsonContent: string): void {
  const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename.endsWith('.json') ? filename : `${filename}.json`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Parses and validates an imported JSON backup file
 */
export function parseProjectBackup(jsonString: string): { property: Property; tasks: Task[] } {
  try {
    const parsed = JSON.parse(jsonString);

    // Support both full backup format and direct property/task objects
    if (parsed.property && Array.isArray(parsed.tasks)) {
      if (!parsed.property.id || !parsed.property.projectName) {
        throw new Error('Invalid project structure: Missing property id or name.');
      }
      return {
        property: parsed.property,
        tasks: parsed.tasks,
      };
    }

    throw new Error('Unrecognized backup format. File must contain property and tasks.');
  } catch (err: any) {
    throw new Error(`Failed to parse backup JSON: ${err.message}`);
  }
}
