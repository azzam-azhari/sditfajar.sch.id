export interface CredentialRow {
  name: string;
  login: string;
  initialPassword: string;
}

/** Netralkan CSV Formula Injection (CWE-1236) agar spreadsheet tidak mengeksekusi rumus. */
export function sanitizeCsvFormula(value: string): string {
  return /^[\s]*[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

/** Format daftar akun baru sebagai string CSV yang aman dari formula injection. */
export function buildCredentialsCsv(credentials: CredentialRow[]): string {
  const escape = (v: string) => `"${sanitizeCsvFormula(v).replace(/"/g, '""')}"`;
  return [
    'nama,login,kata_sandi_awal',
    ...credentials.map((c) => [c.name, c.login, c.initialPassword].map(escape).join(',')),
  ].join('\n');
}

/** Unduh daftar akun baru (nama, login, kata sandi awal) sebagai CSV dari browser. */
export function downloadCredentialsCsv(credentials: CredentialRow[], filename: string): void {
  const csv = buildCredentialsCsv(credentials);
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
