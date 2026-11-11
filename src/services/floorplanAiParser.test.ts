import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import { analyzeFloorplanText, decodeCadShiftedText, extractTextFromPdfData } from './floorplanAiParser';

describe('floorplanAiParser - analyzeFloorplanText', () => {
  const sampleMirantePdfText = `
    EMPREENDIMENTO MIRANTE DA GUANABARA
    AVENIDA OSCAR NIEMEYER, 2300 - SANTO CRISTO - RIO DE JANEIRO/ RJ
    FORRO DE GESSO LEGENDA: ALVENARIA ESTRUTURAL
    NOTAS:
    - CHUVEIRO E AQUECEDOR DE PASSAGEM: NÃO SERÃO ENTREGUES.
    - AR CONDICIONADO: ESTÁ PREVISTA A INFRAESTRUTURA PARA AR CONDICIONADO TIPO SPLIT NOS DORMITÓRIOS.
    VÁLIDO SOMENTE PARA APARTAMENTOS TIPO (2º AO 22º PAVIMENTO) - COLUNA 09
    CURY A CONSTRUTORA DA SUA CASA
  `;

  const sampleCiataCadText = `
    02 03 06 05 04 07 08 09 10 11 12 01 14 15 16 17 19 20 EMPREENDIMENTO CPF 1: ASSINATURA COMPRADOR 1: NOME DO COMPRADOR 2: CPF 2: ASSINATURA COMPRADOR 2: DATA: VISTO INCORPORADOR: ANDAR: APARTAMENTO.: TORRE: NOME DO COMPRADOR 1: 6,78$d2 6(0 (6&$/$ CIATA RESIDENCIAL FORRO DE GESSO LEGENDA: ALVENARIA ESTRUTURAL AVENIDA CIDADE DE LIMA, 340 - SANTO CRISTO- RIO DEJANEIRO - RJ 9È/,'2 620(17( 3$5$ $3$57$0(1726 7,32 ž $2 ž 3$9,0(172 &2/81$6 ( 3 FORRO DE GESSO LEGENDA: ALVENARIA ESTRUTURAL 4 5 6 7 8 9 2 1 10 11 12 14 15 16 17 18 19 20 NOTAS: &+89(,52 ( $48(&('25 '( 3$66$*(0 12 6(52 (175(*8(6 $5 &21',&,21$'2 (67È 35(9,67$ $ ,1)5$(6758785$ 3$5$ $5 &21',&,21$'2 7,32 63/,7 126 '250,7Ï5,26 2 (48,3$0(172 12 6(5È (175(*8( $6 0(','$6 32'(52 62)5(5 $/7(5$d®(6 '( $&25'2 &20 2 ACABAMENTO UTILIZADO. $6 ',0(16®(6 ( /2&$d2 '$6 6$1&$6 ( 9,*$6 32'(52 62)5(5 $/7(5$d®(6 '( $&25'2 &20 352-(72 (63(&Ë),&2
  `;

  it('correctly decodes AutoCAD shifted text blocks', () => {
    const decoded = decodeCadShiftedText('&+89(,52');
    expect(decoded).toContain('CHUVEIRO');
  });

  it('correctly extracts Mirante da Guanabara project name, address, and client builder', () => {
    const result = analyzeFloorplanText(sampleMirantePdfText, 'mirante_da_guanabara.pdf');

    expect(result.projectName).toBe('Mirante da Guanabara');
    expect(result.projectAddress).toContain('Avenida Oscar Niemeyer');
    expect(result.projectAddress).toContain('Rio de Janeiro');
    expect(result.clientName).toContain('Cury');
    expect(result.currency).toBe('BRL');
    expect(result.currencySymbol).toBe('R$');
    expect(result.totalSize).toBe(58);
  });

  it('correctly extracts Ciata Residencial and avoids buyer signature form fields', () => {
    const result = analyzeFloorplanText(sampleCiataCadText, 'ciata_residencial.pdf');

    // Must NOT be "CPF 1: ASSINATURA COMPRADOR 1:"
    expect(result.projectName).toBe('Ciata Residencial');
    expect(result.projectName).not.toContain('CPF');
    expect(result.projectName).not.toContain('ASSINATURA');

    // Clean address without shifted garbage
    expect(result.projectAddress).toBe('Avenida Cidade de Lima, 340 - Santo Cristo, Rio de Janeiro - RJ');
    expect(result.projectAddress).not.toContain('9È');
    expect(result.projectAddress).not.toContain('620');

    // Builder
    expect(result.clientName).toBe('Construtora Cury S.A.');
    expect(result.clientName).not.toContain('6,78');

    // 1-Bedroom typology (38 m²)
    expect(result.totalSize).toBe(38);
    expect(result.rooms.length).toBe(6);

    const quarto = result.rooms.find((r) => r.id === 'room-quarto-1');
    const banho = result.rooms.find((r) => r.id === 'room-banho-1');
    const cozinha = result.rooms.find((r) => r.id === 'room-cozinha-1');

    expect(quarto).toBeDefined();
    expect(banho).toBeDefined();
    expect(cozinha).toBeDefined();

    // Notes must be clean and free of CAD glyphs
    result.detectedNotes.forEach((n) => {
      expect(n).not.toMatch(/[\$\&\(\)\/]{2,}/);
    });
    expect(result.detectedNotes.some((n) => n.includes('Alvenaria estrutural'))).toBe(true);
    expect(result.detectedNotes.some((n) => n.includes('Forro de gesso'))).toBe(true);
  });

  it('correctly processes real-world uploaded Ciata Residencial PDF binary', async () => {
    const pdfPath = 'C:/Users/Svenners/.gemini/antigravity/brain/3041adb6-48bf-48c0-87fd-1ea2d0347ae8/.user_uploaded/media_1794434364087_2496d054.pdf';
    if (!fs.existsSync(pdfPath)) return;

    const buffer = fs.readFileSync(pdfPath);
    const text = await extractTextFromPdfData(buffer);
    const result = analyzeFloorplanText(text, 'bloco_01_2_ao_24_andar_finais_01_e_03.pdf');

    expect(result.projectName).toBe('Ciata Residencial');
    expect(result.projectName).not.toContain('CPF');
    expect(result.projectAddress).toBe('Avenida Cidade de Lima, 340 - Santo Cristo, Rio de Janeiro - RJ');
    expect(result.clientName).toBe('Construtora Cury S.A.');
    expect(result.currency).toBe('BRL');
    expect(result.currencySymbol).toBe('R$');
    expect(result.totalSize).toBeGreaterThanOrEqual(36);
  });
});
