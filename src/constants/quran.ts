/**
 * Daftar 114 surah (mushaf standar, 6236 ayat). `juz` = juz tempat surah dimulai.
 * Dipakai untuk validasi setoran tahfidz dan estimasi progres juz.
 */
export interface Surah {
  number: number;
  name: string;
  ayat: number;
  juz: number;
}

export const SURAHS: Surah[] = [
  { number: 1, name: "Al-Fatihah", ayat: 7, juz: 1 },
  { number: 2, name: "Al-Baqarah", ayat: 286, juz: 1 },
  { number: 3, name: "Ali Imran", ayat: 200, juz: 3 },
  { number: 4, name: "An-Nisa", ayat: 176, juz: 4 },
  { number: 5, name: "Al-Maidah", ayat: 120, juz: 6 },
  { number: 6, name: "Al-Anam", ayat: 165, juz: 7 },
  { number: 7, name: "Al-Araf", ayat: 206, juz: 8 },
  { number: 8, name: "Al-Anfal", ayat: 75, juz: 9 },
  { number: 9, name: "At-Taubah", ayat: 129, juz: 10 },
  { number: 10, name: "Yunus", ayat: 109, juz: 11 },
  { number: 11, name: "Hud", ayat: 123, juz: 11 },
  { number: 12, name: "Yusuf", ayat: 111, juz: 12 },
  { number: 13, name: "Ar-Rad", ayat: 43, juz: 13 },
  { number: 14, name: "Ibrahim", ayat: 52, juz: 13 },
  { number: 15, name: "Al-Hijr", ayat: 99, juz: 14 },
  { number: 16, name: "An-Nahl", ayat: 128, juz: 14 },
  { number: 17, name: "Al-Isra", ayat: 111, juz: 15 },
  { number: 18, name: "Al-Kahf", ayat: 110, juz: 15 },
  { number: 19, name: "Maryam", ayat: 98, juz: 16 },
  { number: 20, name: "Taha", ayat: 135, juz: 16 },
  { number: 21, name: "Al-Anbiya", ayat: 112, juz: 17 },
  { number: 22, name: "Al-Hajj", ayat: 78, juz: 17 },
  { number: 23, name: "Al-Muminun", ayat: 118, juz: 18 },
  { number: 24, name: "An-Nur", ayat: 64, juz: 18 },
  { number: 25, name: "Al-Furqan", ayat: 77, juz: 18 },
  { number: 26, name: "Asy-Syuara", ayat: 227, juz: 19 },
  { number: 27, name: "An-Naml", ayat: 93, juz: 19 },
  { number: 28, name: "Al-Qasas", ayat: 88, juz: 20 },
  { number: 29, name: "Al-Ankabut", ayat: 69, juz: 20 },
  { number: 30, name: "Ar-Rum", ayat: 60, juz: 21 },
  { number: 31, name: "Luqman", ayat: 34, juz: 21 },
  { number: 32, name: "As-Sajdah", ayat: 30, juz: 21 },
  { number: 33, name: "Al-Ahzab", ayat: 73, juz: 21 },
  { number: 34, name: "Saba", ayat: 54, juz: 22 },
  { number: 35, name: "Fatir", ayat: 45, juz: 22 },
  { number: 36, name: "Yasin", ayat: 83, juz: 22 },
  { number: 37, name: "As-Saffat", ayat: 182, juz: 23 },
  { number: 38, name: "Sad", ayat: 88, juz: 23 },
  { number: 39, name: "Az-Zumar", ayat: 75, juz: 23 },
  { number: 40, name: "Gafir", ayat: 85, juz: 24 },
  { number: 41, name: "Fussilat", ayat: 54, juz: 24 },
  { number: 42, name: "Asy-Syura", ayat: 53, juz: 25 },
  { number: 43, name: "Az-Zukhruf", ayat: 89, juz: 25 },
  { number: 44, name: "Ad-Dukhan", ayat: 59, juz: 25 },
  { number: 45, name: "Al-Jasiyah", ayat: 37, juz: 25 },
  { number: 46, name: "Al-Ahqaf", ayat: 35, juz: 26 },
  { number: 47, name: "Muhammad", ayat: 38, juz: 26 },
  { number: 48, name: "Al-Fath", ayat: 29, juz: 26 },
  { number: 49, name: "Al-Hujurat", ayat: 18, juz: 26 },
  { number: 50, name: "Qaf", ayat: 45, juz: 26 },
  { number: 51, name: "Az-Zariyat", ayat: 60, juz: 26 },
  { number: 52, name: "At-Tur", ayat: 49, juz: 27 },
  { number: 53, name: "An-Najm", ayat: 62, juz: 27 },
  { number: 54, name: "Al-Qamar", ayat: 55, juz: 27 },
  { number: 55, name: "Ar-Rahman", ayat: 78, juz: 27 },
  { number: 56, name: "Al-Waqiah", ayat: 96, juz: 27 },
  { number: 57, name: "Al-Hadid", ayat: 29, juz: 27 },
  { number: 58, name: "Al-Mujadilah", ayat: 22, juz: 28 },
  { number: 59, name: "Al-Hasyr", ayat: 24, juz: 28 },
  { number: 60, name: "Al-Mumtahanah", ayat: 13, juz: 28 },
  { number: 61, name: "As-Saff", ayat: 14, juz: 28 },
  { number: 62, name: "Al-Jumuah", ayat: 11, juz: 28 },
  { number: 63, name: "Al-Munafiqun", ayat: 11, juz: 28 },
  { number: 64, name: "At-Tagabun", ayat: 18, juz: 28 },
  { number: 65, name: "At-Talaq", ayat: 12, juz: 28 },
  { number: 66, name: "At-Tahrim", ayat: 12, juz: 28 },
  { number: 67, name: "Al-Mulk", ayat: 30, juz: 29 },
  { number: 68, name: "Al-Qalam", ayat: 52, juz: 29 },
  { number: 69, name: "Al-Haqqah", ayat: 52, juz: 29 },
  { number: 70, name: "Al-Maarij", ayat: 44, juz: 29 },
  { number: 71, name: "Nuh", ayat: 28, juz: 29 },
  { number: 72, name: "Al-Jinn", ayat: 28, juz: 29 },
  { number: 73, name: "Al-Muzzammil", ayat: 20, juz: 29 },
  { number: 74, name: "Al-Muddassir", ayat: 56, juz: 29 },
  { number: 75, name: "Al-Qiyamah", ayat: 40, juz: 29 },
  { number: 76, name: "Al-Insan", ayat: 31, juz: 29 },
  { number: 77, name: "Al-Mursalat", ayat: 50, juz: 29 },
  { number: 78, name: "An-Naba", ayat: 40, juz: 30 },
  { number: 79, name: "An-Naziat", ayat: 46, juz: 30 },
  { number: 80, name: "Abasa", ayat: 42, juz: 30 },
  { number: 81, name: "At-Takwir", ayat: 29, juz: 30 },
  { number: 82, name: "Al-Infitar", ayat: 19, juz: 30 },
  { number: 83, name: "Al-Mutaffifin", ayat: 36, juz: 30 },
  { number: 84, name: "Al-Insyiqaq", ayat: 25, juz: 30 },
  { number: 85, name: "Al-Buruj", ayat: 22, juz: 30 },
  { number: 86, name: "At-Tariq", ayat: 17, juz: 30 },
  { number: 87, name: "Al-Ala", ayat: 19, juz: 30 },
  { number: 88, name: "Al-Gasyiyah", ayat: 26, juz: 30 },
  { number: 89, name: "Al-Fajr", ayat: 30, juz: 30 },
  { number: 90, name: "Al-Balad", ayat: 20, juz: 30 },
  { number: 91, name: "Asy-Syams", ayat: 15, juz: 30 },
  { number: 92, name: "Al-Lail", ayat: 21, juz: 30 },
  { number: 93, name: "Ad-Duha", ayat: 11, juz: 30 },
  { number: 94, name: "Asy-Syarh", ayat: 8, juz: 30 },
  { number: 95, name: "At-Tin", ayat: 8, juz: 30 },
  { number: 96, name: "Al-Alaq", ayat: 19, juz: 30 },
  { number: 97, name: "Al-Qadr", ayat: 5, juz: 30 },
  { number: 98, name: "Al-Bayyinah", ayat: 8, juz: 30 },
  { number: 99, name: "Az-Zalzalah", ayat: 8, juz: 30 },
  { number: 100, name: "Al-Adiyat", ayat: 11, juz: 30 },
  { number: 101, name: "Al-Qariah", ayat: 11, juz: 30 },
  { number: 102, name: "At-Takasur", ayat: 8, juz: 30 },
  { number: 103, name: "Al-Asr", ayat: 3, juz: 30 },
  { number: 104, name: "Al-Humazah", ayat: 9, juz: 30 },
  { number: 105, name: "Al-Fil", ayat: 5, juz: 30 },
  { number: 106, name: "Quraisy", ayat: 4, juz: 30 },
  { number: 107, name: "Al-Maun", ayat: 7, juz: 30 },
  { number: 108, name: "Al-Kausar", ayat: 3, juz: 30 },
  { number: 109, name: "Al-Kafirun", ayat: 6, juz: 30 },
  { number: 110, name: "An-Nasr", ayat: 3, juz: 30 },
  { number: 111, name: "Al-Lahab", ayat: 5, juz: 30 },
  { number: 112, name: "Al-Ikhlas", ayat: 4, juz: 30 },
  { number: 113, name: "Al-Falaq", ayat: 5, juz: 30 },
  { number: 114, name: "An-Nas", ayat: 6, juz: 30 },
];

export function getSurah(number: number): Surah | undefined {
  return SURAHS[number - 1];
}

/** Jumlah ayat dalam rentang bacaan lintas surah (inklusif); 0 bila rentang tidak valid. */
export function countAyatInRange(surahStart: number, ayatStart: number, surahEnd: number, ayatEnd: number): number {
  if (surahEnd < surahStart || (surahEnd === surahStart && ayatEnd < ayatStart)) return 0;
  if (surahStart === surahEnd) return ayatEnd - ayatStart + 1;
  let total = (getSurah(surahStart)?.ayat ?? 0) - ayatStart + 1;
  for (let n = surahStart + 1; n < surahEnd; n++) total += getSurah(n)?.ayat ?? 0;
  return total + ayatEnd;
}

/** Titik mulai bacaan berikutnya: ayat sesudah batas terakhir, pindah surah bila surah selesai. */
export function nextReadingStart(surah: number, ayat: number): { surah: number; ayat: number } {
  const s = getSurah(surah);
  if (s && ayat < s.ayat) return { surah, ayat: ayat + 1 };
  return surah < 114 ? { surah: surah + 1, ayat: 1 } : { surah: 1, ayat: 1 };
}

export const TAHFIDZ_PREDICATES = ['mumtaz', 'jayyid_jiddan', 'jayyid', 'maqbul'] as const;
export type TahfidzPredicate = (typeof TAHFIDZ_PREDICATES)[number];

export const PREDICATE_LABELS: Record<TahfidzPredicate, string> = {
  mumtaz: 'Mumtaz',
  jayyid_jiddan: 'Jayyid Jiddan',
  jayyid: 'Jayyid',
  maqbul: 'Maqbul',
};

/** Tingkat tahsin: buku jilid 1–6, lalu Al-Qur'an (tahsin_records.level). */
export const TAHSIN_LEVELS = ['jilid_1', 'jilid_2', 'jilid_3', 'jilid_4', 'jilid_5', 'jilid_6', 'alquran'] as const;
export type TahsinLevel = (typeof TAHSIN_LEVELS)[number];

export const TAHSIN_LEVEL_LABELS: Record<TahsinLevel, string> = {
  jilid_1: 'Jilid 1',
  jilid_2: 'Jilid 2',
  jilid_3: 'Jilid 3',
  jilid_4: 'Jilid 4',
  jilid_5: 'Jilid 5',
  jilid_6: 'Jilid 6',
  alquran: "Al-Qur'an",
};

/** Aspek nilai setoran tahsin & tahfidz (0–100). */
export const SCORE_ASPECTS = [
  { key: 'score_tajwid', label: 'Tajwid' },
  { key: 'score_makhraj', label: 'Makhraj' },
  { key: 'score_kelancaran', label: 'Kelancaran' },
] as const;
export type ScoreKey = (typeof SCORE_ASPECTS)[number]['key'];
