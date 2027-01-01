import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ID_CARD_CONFIG,
  ID_CARD_SIZE_OPTIONS,
  ID_CARD_TEMPLATES,
  LANYARD_SIZE_OPTIONS,
  getIdCardSizeOption,
  getLanyardSizeOption,
  normalizeIdCardConfig,
} from './id-card-config';

describe('id-card-config', () => {
  it('returns default config for empty or invalid input', () => {
    expect(normalizeIdCardConfig(null)).toEqual(DEFAULT_ID_CARD_CONFIG);
    expect(normalizeIdCardConfig('bad')).toEqual(DEFAULT_ID_CARD_CONFIG);
    expect(normalizeIdCardConfig([])).toEqual(DEFAULT_ID_CARD_CONFIG);
  });

  it('merges valid partial fields cleanly and supports showQrCode=false, cardSize, and lanyardSize', () => {
    const result = normalizeIdCardConfig({
      template: 'islamic_geometric',
      orientation: 'landscape',
      cardSize: 'B3',
      showQrCode: false,
      primaryColor: '#065F46',
      accentColor: '#d97706',
      finish: 'holographic',
      metal: 'gold',
      cornerRadius: 0.75,
      lanyardSize: '25mm',
      lanyardText: 'SDIT FAJAR DEPOK',
      lanyardBackText: 'NPSN 12345678',
      backRules: ['Aturan 1', 'Aturan 2'],
    });

    expect(result.template).toBe('islamic_geometric');
    // cardSize B3 memaksa orientation sinkron ke portrait
    expect(result.cardSize).toBe('B3');
    expect(result.orientation).toBe('portrait');
    expect(result.showQrCode).toBe(false);
    expect(result.primaryColor).toBe('#065f46');
    expect(result.finish).toBe('holographic');
    expect(result.metal).toBe('gold');
    expect(result.cornerRadius).toBe(0.75);
    expect(result.lanyardSize).toBe('25mm');
    expect(result.lanyardText).toBe('SDIT FAJAR DEPOK');
    expect(result.lanyardBackText).toBe('NPSN 12345678');
    expect(result.backRules).toEqual(['Aturan 1', 'Aturan 2']);
    expect(result.cardTitle).toBe(DEFAULT_ID_CARD_CONFIG.cardTitle);
  });

  it('infers A1 for legacy landscape configs without cardSize', () => {
    const result = normalizeIdCardConfig({ orientation: 'landscape' });
    expect(result.cardSize).toBe('A1');
    expect(result.orientation).toBe('landscape');
  });

  it('sanitizes invalid colors, template, cardSize, lanyardSize, and out-of-range cornerRadius', () => {
    const result = normalizeIdCardConfig({
      template: 'nonexistent',
      primaryColor: 'red',
      cornerRadius: 5,
      finish: 'sparkly',
      metal: 'bronze',
      cardSize: 'Z9',
      lanyardSize: '99mm',
    });

    expect(ID_CARD_TEMPLATES[0].id).toBe('islamic_geometric');
    expect(result.template).toBe('islamic_geometric');
    expect(result.primaryColor).toBe(DEFAULT_ID_CARD_CONFIG.primaryColor);
    expect(result.cornerRadius).toBe(1);
    expect(result.finish).toBe('glossy');
    expect(result.metal).toBe('silver');
    expect(result.cardSize).toBe('B1');
    expect(result.lanyardSize).toBe('15mm');
  });

  it('provides all 7 standard ID card sizes and 5 standard lanyard size presets', () => {
    expect(ID_CARD_SIZE_OPTIONS.map((o) => o.id)).toEqual(['B1', 'B2', 'B3', 'B4', 'A1', 'A2', 'A3']);
    expect(getIdCardSizeOption('B2')).toMatchObject({
      exportWidthPx: 827,
      exportHeightPx: 1240,
      orientation: 'portrait',
    });
    expect(getIdCardSizeOption('A3')).toMatchObject({
      exportWidthPx: 1181,
      exportHeightPx: 945,
      orientation: 'landscape',
    });
    expect(getIdCardSizeOption('invalid', 'landscape').id).toBe('A1');

    expect(LANYARD_SIZE_OPTIONS.map((o) => o.id)).toEqual(['10mm', '15mm', '20mm', '25mm', '30mm']);
    expect(getLanyardSizeOption('30mm').exportWidthPx).toBe(7874);
    expect(getLanyardSizeOption('30mm').exportHeightPx).toBe(236);
    expect(getLanyardSizeOption('invalid').id).toBe('15mm');
  });
});
