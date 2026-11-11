import { describe, it, expect } from 'vitest';
import { analyzeFloorplanText } from './floorplanAiParser';

describe('floorplanAiParser - analyzeFloorplanText', () => {
  const samplePdfText = `
    EMPREENDIMENTO MIRANTE DA GUANABARA
    AVENIDA OSCAR NIEMEYER, 2300 - SANTO CRISTO - RIO DE JANEIRO/ RJ
    FORRO DE GESSO LEGENDA: ALVENARIA ESTRUTURAL
    NOTAS:
    - CHUVEIRO E AQUECEDOR DE PASSAGEM: NÃO SERÃO ENTREGUES.
    - AR CONDICIONADO: ESTÁ PREVISTA A INFRAESTRUTURA PARA AR CONDICIONADO TIPO SPLIT NOS DORMITÓRIOS.
    VÁLIDO SOMENTE PARA APARTAMENTOS TIPO (2º AO 22º PAVIMENTO) - COLUNA 09
    CURY A CONSTRUTORA DA SUA CASA
  `;

  it('correctly extracts project name, address, and client builder', () => {
    const result = analyzeFloorplanText(samplePdfText, 'mirante_da_guanabara.pdf');

    expect(result.projectName).toBe('Mirante da Guanabara');
    expect(result.projectAddress).toContain('Avenida Oscar Niemeyer');
    expect(result.projectAddress).toContain('Rio de Janeiro');
    expect(result.clientName).toContain('Cury');
  });

  it('detects Brazilian Real (BRL) currency from address and Brazilian terminology', () => {
    const result = analyzeFloorplanText(samplePdfText, 'mirante_da_guanabara.pdf');

    expect(result.currency).toBe('BRL');
    expect(result.currencySymbol).toBe('R$');
  });

  it('detects architectural specifications and notes', () => {
    const result = analyzeFloorplanText(samplePdfText, 'mirante_da_guanabara.pdf');

    expect(result.detectedNotes.some((n) => n.includes('Alvenaria estrutural'))).toBe(true);
    expect(result.detectedNotes.some((n) => n.includes('Forro de gesso'))).toBe(true);
    expect(result.detectedNotes.some((n) => n.includes('Split'))).toBe(true);
  });

  it('generates the matching rooms catalog and calculated total square meters', () => {
    const result = analyzeFloorplanText(samplePdfText, 'mirante_da_guanabara.pdf');

    expect(result.rooms.length).toBeGreaterThanOrEqual(6);
    expect(result.totalSize).toBe(58);
    expect(result.sizeUnit).toBe('m²');

    const dorm1 = result.rooms.find((r) => r.id === 'room-dorm-1');
    const cozinha = result.rooms.find((r) => r.id === 'room-cozinha');
    const varanda = result.rooms.find((r) => r.id === 'room-varanda');

    expect(dorm1).toBeDefined();
    expect(cozinha).toBeDefined();
    expect(varanda).toBeDefined();
  });
});
