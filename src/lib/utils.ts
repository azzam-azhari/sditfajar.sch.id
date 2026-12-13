export { cn } from "cn"

export function formatRupiah(value: number): string {
  return `Rp ${Math.round(value).toLocaleString("id-ID")}`
}

/** Ganjil/Genap dari nama semester ("Semester 1", "Semester Genap", "II", ...); null bila tak dikenali. */
export function semesterTermLabel(name: string | null | undefined): "Ganjil" | "Genap" | null {
  const n = (name ?? "").toLowerCase()
  if (/\bgenap\b|\b2\b|\bii\b/.test(n)) return "Genap"
  if (/\bganjil\b|\b1\b|\bi\b/.test(n)) return "Ganjil"
  return null
}
