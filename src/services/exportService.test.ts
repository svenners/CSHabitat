import { describe, it, expect } from 'vitest';
import {
  escapeCsvCell,
  generateTasksCsv,
  generateProjectBackup,
  parseProjectBackup,
} from './exportService';
import { Task, Category, Property } from '../types';

describe('exportService', () => {
  const mockCategories: Category[] = [
    {
      id: 'build',
      name: 'Build',
      namePt: 'Construção',
      group: 'General',
      icon: 'Hammer',
      order: 1,
      proposedBudget: 10000,
      actualCost: 9000,
    },
  ];

  const mockProperty: Property = {
    id: 'test-prop',
    projectName: 'Test Villa, Portugal',
    projectAddress: 'Rua Principal 10',
    clientName: 'John Doe',
    clientAddress: 'Cascais',
    clientPhoneNumber: '+351 900 000 000',
    currency: 'EUR',
    currencySymbol: '€',
    rooms: [
      { id: 'room-1', name: 'Living Room', namePt: 'Sala de Estar', areaM2: 30 },
    ],
  };

  const mockTasks: Task[] = [
    {
      id: 'task-1',
      propertyId: 'test-prop',
      categoryId: 'build',
      section: 'Demolition',
      sectionPt: 'Demolição',
      taskName: { en: 'Remove walls, tiles', pt: 'Remover paredes, azulejos' },
      scope: { en: 'Strip down to core', pt: 'Remoção até à estrutura' },
      contractorName: 'Alves & Silva Lda',
      estimatedBudget: 3500,
      actualCost: 3200,
      roomId: 'room-1',
      status: 'Completed',
      externalUrls: ['https://example.com/quote-1'],
      attachments: [],
    },
  ];

  it('correctly escapes CSV cells with commas, quotes, and newlines', () => {
    expect(escapeCsvCell('Simple text')).toBe('Simple text');
    expect(escapeCsvCell('Text, with comma')).toBe('"Text, with comma"');
    expect(escapeCsvCell('Text with "quotes"')).toBe('"Text with ""quotes"""');
    expect(escapeCsvCell('Line 1\nLine 2')).toBe('"Line 1\nLine 2"');
    expect(escapeCsvCell(1234)).toBe('1234');
    expect(escapeCsvCell(null)).toBe('');
    expect(escapeCsvCell(undefined)).toBe('');
  });

  it('generates English CSV content correctly', () => {
    const csv = generateTasksCsv(mockTasks, mockCategories, mockProperty, false);
    expect(csv).toContain('Category,Section,Task Name');
    expect(csv).toContain('Build');
    expect(csv).toContain('Demolition');
    expect(csv).toContain('"Remove walls, tiles"');
    expect(csv).toContain('Living Room');
    expect(csv).toContain('Alves & Silva Lda');
    expect(csv).toContain('3500');
    expect(csv).toContain('3200');
    expect(csv).toContain('300'); // variance 3500 - 3200
  });

  it('generates Portuguese CSV content correctly', () => {
    const csv = generateTasksCsv(mockTasks, mockCategories, mockProperty, true);
    expect(csv).toContain('Categoria,Seção,Nome da Tarefa');
    expect(csv).toContain('Construção');
    expect(csv).toContain('Demolição');
    expect(csv).toContain('"Remover paredes, azulejos"');
    expect(csv).toContain('Sala de Estar');
  });

  it('generates and parses project backup JSON', () => {
    const jsonStr = generateProjectBackup(mockProperty, mockTasks);
    expect(jsonStr).toContain('cshabitat-backup');
    expect(jsonStr).toContain('Test Villa, Portugal');

    const parsed = parseProjectBackup(jsonStr);
    expect(parsed.property.id).toBe('test-prop');
    expect(parsed.property.projectName).toBe('Test Villa, Portugal');
    expect(parsed.tasks).toHaveLength(1);
    expect(parsed.tasks[0].id).toBe('task-1');
  });

  it('throws descriptive error on invalid backup JSON', () => {
    expect(() => parseProjectBackup('invalid-json')).toThrow();
    expect(() => parseProjectBackup('{"invalid": true}')).toThrow('Unrecognized backup format');
  });
});
