export type LearningToolGender = 'L' | 'P' | null;

export interface LearningToolStudent {
  id: string;
  name: string;
  nickname: string | null;
  nis: string;
  gender: LearningToolGender;
}

export interface LearningToolClassroom {
  id: string;
  name: string;
  isMyClass: boolean;
  students: LearningToolStudent[];
}

export interface RandomGroup {
  index: number;
  members: LearningToolStudent[];
  leaderId: string | null;
}

/**
 * Mengacak urutan array menggunakan algoritma Fisher-Yates tanpa memutasi input.
 */
export function shuffleItems<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T[] {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return result;
}

export interface SplitIntoRandomGroupsOptions {
  groupCount: number;
  balanceGender?: boolean;
  pickLeader?: boolean;
  rng?: () => number;
}

/**
 * Membagi daftar siswa ke dalam `groupCount` kelompok acak secara merata (selisih maks ±1).
 * Jika `balanceGender` aktif, siswa L/P/lainnya didistribusikan bergantian (round-robin)
 * setelah diacak di masing-masing ember gender agar komposisi seimbang.
 */
export function splitIntoRandomGroups(
  students: readonly LearningToolStudent[],
  options: SplitIntoRandomGroupsOptions
): RandomGroup[] {
  const count = Math.floor(options.groupCount);
  if (!Number.isFinite(count) || count < 1 || students.length === 0) {
    return [];
  }

  const effectiveCount = Math.min(count, students.length);
  const rng = options.rng ?? Math.random;
  const buckets: LearningToolStudent[][] = Array.from(
    { length: effectiveCount },
    () => []
  );

  if (options.balanceGender) {
    const males = shuffleItems(
      students.filter((s) => s.gender === 'L'),
      rng
    );
    const females = shuffleItems(
      students.filter((s) => s.gender === 'P'),
      rng
    );
    const unknown = shuffleItems(
      students.filter((s) => s.gender !== 'L' && s.gender !== 'P'),
      rng
    );

    // Acak titik awal round-robin agar kelompok pertama tidak selalu menerima kelebihan yang sama.
    let cursor = Math.floor(rng() * effectiveCount);
    const ordered = [...males, ...females, ...unknown];
    for (const student of ordered) {
      buckets[cursor % effectiveCount].push(student);
      cursor += 1;
    }
  } else {
    const shuffled = shuffleItems(students, rng);
    shuffled.forEach((student, idx) => {
      buckets[idx % effectiveCount].push(student);
    });
  }

  return buckets.map((rawMembers, i) => {
    const members = options.balanceGender ? shuffleItems(rawMembers, rng) : rawMembers;
    const leaderId =
      options.pickLeader && members.length > 0
        ? members[Math.floor(rng() * members.length)].id
        : null;
    return {
      index: i + 1,
      members,
      leaderId,
    };
  });
}

/**
 * Menghitung indeks segmen yang berada tepat di bawah jarum penunjuk atas (jam 12).
 * Segmen digambar searah jarum jam dimulai dari jam 12 (sudut 0° = atas),
 * sehingga setelah roda diputar searah jarum jam sebesar `rotationDeg`,
 * posisi jarum menunjuk ke sudut lokal `((-rotationDeg) mod 360)`.
 */
export function resolveWheelWinnerIndex(
  rotationDeg: number,
  segmentCount: number
): number {
  if (!Number.isFinite(segmentCount) || segmentCount <= 0) {
    return -1;
  }
  const normalized = (((-rotationDeg) % 360) + 360) % 360;
  const sliceAngle = 360 / segmentCount;
  return Math.floor(normalized / sliceAngle) % segmentCount;
}

/**
 * Menghitung sudut rotasi akhir (searah jarum jam, selalu maju 5-7 putaran penuh)
 * agar jarum atas berhenti di rentang aman (20%-80%) dalam segmen `targetIndex`.
 */
export function computeTargetRotation(
  currentRotationDeg: number,
  targetIndex: number,
  segmentCount: number,
  rng: () => number = Math.random
): number {
  if (segmentCount <= 0 || targetIndex < 0 || targetIndex >= segmentCount) {
    return currentRotationDeg;
  }

  const sliceAngle = 360 / segmentCount;
  const safeOffset = 0.2 + rng() * 0.6;
  const desiredLocalAngle = (targetIndex + safeOffset) * sliceAngle;
  const desiredMod = (((-desiredLocalAngle) % 360) + 360) % 360;

  const currentMod = ((currentRotationDeg % 360) + 360) % 360;
  const deltaMod = ((desiredMod - currentMod) + 360) % 360;
  const fullSpins = 5 + Math.floor(rng() * 3); // 5, 6, atau 7 putaran penuh

  return currentRotationDeg + fullSpins * 360 + deltaMod;
}

/**
 * Mengambil teks nama tampilan yang ringkas dan jelas untuk label di roda / daftar.
 */
export function getShortStudentLabel(
  student: LearningToolStudent,
  maxLength = 16
): string {
  const source = student.nickname?.trim() || student.name.trim();
  if (source.length <= maxLength) return source;
  const firstWord = source.split(/\s+/)[0] ?? source;
  if (firstWord.length <= maxLength) return firstWord;
  return `${firstWord.slice(0, Math.max(1, maxLength - 1))}…`;
}
