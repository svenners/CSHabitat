import { describe, it, expect } from 'vitest';
import { isPdfDocument } from './FloorplanViewer';

describe('isPdfDocument', () => {
  it('returns false for explicit image URLs even when display name ends with .pdf', () => {
    expect(isPdfDocument('/floorplans/mirante_da_guanabara.png', 'Mirante_da_Guanabara_Planta_Tipo.pdf')).toBe(false);
    expect(isPdfDocument('/floorplans/blueprint.jpg?v=2', 'Blueprint.pdf')).toBe(false);
    expect(isPdfDocument('data:image/png;base64,iVBORw0KGgo=', 'Blueprint.pdf')).toBe(false);
  });

  it('returns true for PDF URLs, data URIs, and extensionless upload URLs with .pdf name', () => {
    expect(isPdfDocument('/floorplans/mirante_da_guanabara.pdf')).toBe(true);
    expect(isPdfDocument('/api/uploads/fp-12345', 'Mirante_da_Guanabara_Planta_Tipo.pdf')).toBe(true);
    expect(isPdfDocument('data:application/pdf;base64,JVBERi0xLjQK', 'Blueprint')).toBe(true);
  });

  it('returns false for missing or non-PDF URLs', () => {
    expect(isPdfDocument(undefined, 'Blueprint.pdf')).toBe(false);
    expect(isPdfDocument('/api/uploads/fp-12345', 'Blueprint.png')).toBe(false);
  });
});
