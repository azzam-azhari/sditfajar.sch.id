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

export type PairGenderMode = 'same_gender' | 'mixed_gender' | 'any';
export type OddStudentHandling = 'trio' | 'solo';
export type RandomPairCategory = 'L-L' | 'P-P' | 'L-P' | 'mixed' | 'unknown';

export interface RandomPair {
  index: number;
  members: LearningToolStudent[];
  category: RandomPairCategory;
  isTrio: boolean;
}

export interface CreateRandomPairsOptions {
  mode?: PairGenderMode;
  oddHandling?: OddStudentHandling;
  rng?: () => number;
}

export interface CreateRandomPairsResult {
  pairs: RandomPair[];
  unpaired: LearningToolStudent[];
}

function resolvePairCategory(
  members: readonly LearningToolStudent[]
): RandomPairCategory {
  if (members.length === 0) return 'unknown';
  const hasMale = members.some((m) => m.gender === 'L');
  const hasFemale = members.some((m) => m.gender === 'P');
  const hasUnknown = members.some((m) => m.gender === null);

  if (hasMale && !hasFemale && !hasUnknown) return 'L-L';
  if (hasFemale && !hasMale && !hasUnknown) return 'P-P';
  if (!hasMale && !hasFemale && hasUnknown) return 'unknown';
  if (
    hasMale &&
    hasFemale &&
    !hasUnknown &&
    members.length === 2
  ) {
    return 'L-P';
  }
  return 'mixed';
}

function pairPool(
  pool: readonly LearningToolStudent[],
  oddHandling: OddStudentHandling
): { groups: LearningToolStudent[][]; unpaired: LearningToolStudent[] } {
  const groups: LearningToolStudent[][] = [];
  const unpaired: LearningToolStudent[] = [];

  for (let i = 0; i < pool.length; i += 2) {
    if (i + 1 < pool.length) {
      groups.push([pool[i], pool[i + 1]]);
    } else if (oddHandling === 'trio' && groups.length > 0) {
      groups[groups.length - 1].push(pool[i]);
    } else {
      unpaired.push(pool[i]);
    }
  }

  return { groups, unpaired };
}

/**
 * Memasangkan daftar siswa secara acak berdasarkan aturan jenis kelamin:
 * - `same_gender` (default): L dengan L, P dengan P (tidak pernah mencampur L & P).
 * - `mixed_gender`: mengutamakan pasangan 1L–1P, lalu memasangkan sisa gender terbanyak.
 * - `any`: bebas acak tanpa batasan gender.
 */
export function createRandomPairs(
  students: readonly LearningToolStudent[],
  options: CreateRandomPairsOptions = {}
): CreateRandomPairsResult {
  if (students.length === 0) {
    return { pairs: [], unpaired: [] };
  }

  const mode = options.mode ?? 'same_gender';
  const oddHandling = options.oddHandling ?? 'trio';
  const rng = options.rng ?? Math.random;

  let rawGroups: LearningToolStudent[][] = [];
  let unpaired: LearningToolStudent[] = [];

  if (mode === 'same_gender') {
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

    const maleResult = pairPool(males, oddHandling);
    const femaleResult = pairPool(females, oddHandling);
    const unknownResult = pairPool(unknown, oddHandling);

    rawGroups = [
      ...maleResult.groups,
      ...femaleResult.groups,
      ...unknownResult.groups,
    ];
    unpaired = [
      ...maleResult.unpaired,
      ...femaleResult.unpaired,
      ...unknownResult.unpaired,
    ];
  } else if (mode === 'mixed_gender') {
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

    const mixedCount = Math.min(males.length, females.length);
    for (let i = 0; i < mixedCount; i += 1) {
      rawGroups.push([males[i], females[i]]);
    }

    const leftovers = shuffleItems(
      [...males.slice(mixedCount), ...females.slice(mixedCount), ...unknown],
      rng
    );
    const leftoverResult = pairPool(leftovers, 'solo');
    rawGroups.push(...leftoverResult.groups);

    if (leftoverResult.unpaired.length === 1) {
      const lastOne = leftoverResult.unpaired[0];
      if (oddHandling === 'trio' && rawGroups.length > 0) {
        rawGroups[rawGroups.length - 1].push(lastOne);
      } else {
        unpaired.push(lastOne);
      }
    } else {
      unpaired.push(...leftoverResult.unpaired);
    }
  } else {
    const shuffled = shuffleItems(students, rng);
    const anyResult = pairPool(shuffled, oddHandling);
    rawGroups = anyResult.groups;
    unpaired = anyResult.unpaired;
  }

  const pairs: RandomPair[] = rawGroups.map((members, idx) => ({
    index: idx + 1,
    members,
    category: resolvePairCategory(members),
    isTrio: members.length === 3,
  }));

  return { pairs, unpaired };
}
