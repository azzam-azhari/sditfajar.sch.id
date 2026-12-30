const YOUTUBE_VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
  'youtu.be',
  'www.youtu.be',
]);

const IFRAME_SRC_REGEX = /\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)')/i;

export interface ParsedYouTubeInput {
  videoId: string;
  embedUrl: string;
  watchUrl: string;
}

export function buildYouTubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}`;
}

export function buildYouTubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

function extractUrlFromPossibleIframe(input: string): string | null {
  if (!/<iframe\b/i.test(input)) return input;
  const match = input.match(IFRAME_SRC_REGEX);
  const src = match?.[1] ?? match?.[2] ?? null;
  return src ? src.trim() : null;
}

/**
 * Mengekstrak ID video YouTube (11 karakter) secara aman dari:
 * - kode `<iframe>` utuh (youtube.com/embed atau youtube-nocookie.com/embed)
 * - URL embed langsung
 * - URL watch (`youtube.com/watch?v=...`)
 * - URL pendek (`youtu.be/...`)
 * - URL `/shorts/...` atau `/live/...`
 * - ID 11 karakter langsung
 *
 * Host di luar daftar resmi YouTube akan ditolak (mengembalikan null).
 */
export function parseYouTubeVideoId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const candidateText = extractUrlFromPossibleIframe(trimmed);
  if (!candidateText) return null;

  if (YOUTUBE_VIDEO_ID_REGEX.test(candidateText)) {
    return candidateText;
  }

  let normalizedUrl = candidateText;
  if (!/^https?:\/\//i.test(normalizedUrl)) {
    const firstHost = normalizedUrl.split(/[/?#]/, 1)[0]?.toLowerCase() ?? '';
    if (!ALLOWED_YOUTUBE_HOSTS.has(firstHost)) return null;
    normalizedUrl = `https://${normalizedUrl}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(normalizedUrl);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;

  const hostname = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(hostname)) return null;

  const segments = parsed.pathname.split('/').filter(Boolean);
  let videoId: string | null = null;

  if (hostname === 'youtu.be' || hostname === 'www.youtu.be') {
    videoId = segments[0] ?? null;
  } else if (parsed.pathname === '/watch' || parsed.pathname === '/watch/') {
    videoId = parsed.searchParams.get('v');
  } else if (segments[0] === 'embed' || segments[0] === 'shorts' || segments[0] === 'live') {
    videoId = segments[1] ?? null;
  }

  if (!videoId || !YOUTUBE_VIDEO_ID_REGEX.test(videoId)) {
    return null;
  }

  return videoId;
}

export function parseYouTubeInput(rawInput: string): ParsedYouTubeInput | null {
  const videoId = parseYouTubeVideoId(rawInput);
  if (!videoId) return null;
  return {
    videoId,
    embedUrl: buildYouTubeEmbedUrl(videoId),
    watchUrl: buildYouTubeWatchUrl(videoId),
  };
}

/**
 * Memvalidasi & menormalkan tautan YouTube apa pun (watch, youtu.be, shorts,
 * live, playlist, atau channel @handle) untuk tombol "Tonton di YouTube".
 */
export function normalizeYouTubeUrl(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    const firstHost = candidate.split(/[/?#]/, 1)[0]?.toLowerCase() ?? '';
    if (!ALLOWED_YOUTUBE_HOSTS.has(firstHost)) return null;
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;

  const hostname = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(hostname)) return null;

  return parsed.toString();
}
