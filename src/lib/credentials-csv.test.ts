import { describe, expect, it } from 'vitest';
import { buildCredentialsCsv, sanitizeCsvFormula } from './credentials-csv';

describe('credentials-csv', () => {
  it('menetralkan awalan rumus spreadsheet (=, +, -, @, tab, CR) termasuk setelah spasi', () => {
    expect(sanitizeCsvFormula('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(sanitizeCsvFormula('+cmd|calc')).toBe("'+cmd|calc");
    expect(sanitizeCsvFormula('-1+1')).toBe("'-1+1");
    expect(sanitizeCsvFormula('@evil')).toBe("'@evil");
    expect(sanitizeCsvFormula('\t=1+1')).toBe("'\t=1+1");
    expect(sanitizeCsvFormula('\r=1+1')).toBe("'\r=1+1");
    expect(sanitizeCsvFormula('  =HYPERLINK("https://evil.example")')).toBe(
      `'  =HYPERLINK("https://evil.example")`
    );
  });

  it('membiarkan nama, NIS, dan kata sandi normal tetap utuh', () => {
    expect(sanitizeCsvFormula('Ahmad Fauzi')).toBe('Ahmad Fauzi');
    expect(sanitizeCsvFormula('20260101')).toBe('20260101');
    expect(sanitizeCsvFormula('FajarMurid-Abc12345!')).toBe('FajarMurid-Abc12345!');
  });

  it('membangun CSV dengan sanitasi formula dan escape tanda kutip ganda', () => {
    const csv = buildCredentialsCsv([
      {
        name: '=IMPORTXML("https://evil.example","//a")',
        login: '20260101',
        initialPassword: 'FajarMurid-Xy123456!',
      },
      {
        name: 'Siti "Aisyah"',
        login: '+628123456789',
        initialPassword: 'WaliFajar-Ab123456!',
      },
    ]);
    const lines = csv.split('\n');
    expect(lines[0]).toBe('nama,login,kata_sandi_awal');
    expect(lines[1]).toBe(`"'=IMPORTXML(""https://evil.example"",""//a"")","20260101","FajarMurid-Xy123456!"`);
    expect(lines[2]).toBe(`"Siti ""Aisyah""","'+628123456789","WaliFajar-Ab123456!"`);
  });
});
