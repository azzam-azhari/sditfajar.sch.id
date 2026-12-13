export interface CredentialRow {
  name: string;
  login: string;
  initialPassword: string;
}

/** Unduh daftar akun baru (nama, login, kata sandi awal) sebagai CSV dari browser. */
export function downloadCredentialsCsv(credentials: CredentialRow[], filename: string): void {
  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const csv = [
    'nama,login,kata_sandi_awal',
    ...credentials.map((c) => [c.name, c.login, c.initialPassword].map(escape).join(',')),
  ].join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
