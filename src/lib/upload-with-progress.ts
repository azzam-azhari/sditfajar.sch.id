import type { ActionError, ActionResult } from '@/types/action.types';

export type UploadPhase = 'idle' | 'uploading' | 'processing' | 'done' | 'error';

export interface UploadProgressState {
  phase: UploadPhase;
  /** 0–45 byte unggahan ke server, 45–88 proses linear server/cloud, 88–96 pelambat lembur, 100 selesai. */
  percent: number;
  loadedBytes: number;
  totalBytes: number;
  bytesPerSecond: number;
  etaSeconds: number | null;
  fileName?: string;
  label?: string;
  errorMessage?: string;
}

export type UploadResult<T> = ActionResult<T> & { cancelled?: boolean };

export interface UploadWithProgressOptions {
  onProgress?: (state: UploadProgressState) => void;
  signal?: AbortSignal;
  fileName?: string;
  uploadingLabel?: string;
  processingLabel?: string;
  totalBytesHint?: number;
  timeoutMs?: number;
  /** Jeda singkat saat 100% agar status "Unggahan selesai" sempat terlihat sebelum dialog menutup. */
  settleDelayMs?: number;
}

const DEFAULT_TIMEOUT_MS = 120_000;
const TICK_MS = 80;
const DEFAULT_SETTLE_DELAY_MS = 260;

export const UPLOAD_PHASE_MAX_PERCENT = 45;
export const PROCESSING_LINEAR_END_PERCENT = 88;
export const PROCESSING_MAX_PERCENT = 96;

const BASE_SERVER_MS = 1600;
const SERVER_MS_PER_MB = 900;
const MIN_SERVER_MS = 1200;
const MAX_SERVER_MS = 12_000;
const CALIBRATION_EMA_ALPHA = 0.35;
const SPEED_EMA_ALPHA = 0.3;

let serverDurationScale = 1;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function resetUploadCalibration(): void {
  serverDurationScale = 1;
}

export function estimateServerDurationMs(totalBytes: number): number {
  const sizeMb = Math.max(0, Number.isFinite(totalBytes) ? totalBytes : 0) / (1024 * 1024);
  const raw = (BASE_SERVER_MS + sizeMb * SERVER_MS_PER_MB) * serverDurationScale;
  return clamp(Math.round(raw), MIN_SERVER_MS, MAX_SERVER_MS);
}

function recordServerDuration(totalBytes: number, actualServerMs: number): void {
  if (!Number.isFinite(actualServerMs) || actualServerMs < 150 || actualServerMs > 60_000) {
    return;
  }
  const sizeMb = Math.max(0, Number.isFinite(totalBytes) ? totalBytes : 0) / (1024 * 1024);
  const baselineMs = BASE_SERVER_MS + sizeMb * SERVER_MS_PER_MB;
  const ratio = clamp(actualServerMs / baselineMs, 0.4, 2.5);
  serverDurationScale = CALIBRATION_EMA_ALPHA * ratio + (1 - CALIBRATION_EMA_ALPHA) * serverDurationScale;
}

export function formatUploadBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function formatUploadEta(seconds: number | null): string | null {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return null;
  if (seconds < 1) return '< 1 dtk lagi';
  const rounded = Math.ceil(seconds);
  if (rounded < 60) return `~${rounded} dtk lagi`;
  const minutes = Math.floor(rounded / 60);
  const remSeconds = rounded % 60;
  return remSeconds > 0 ? `~${minutes} mnt ${remSeconds} dtk lagi` : `~${minutes} mnt lagi`;
}

export function computeUploadPercent(loaded: number, total: number): number {
  if (!Number.isFinite(loaded) || !Number.isFinite(total) || total <= 0) return 0;
  const ratio = clamp(loaded / total, 0, 1);
  return clamp(Math.round(ratio * UPLOAD_PHASE_MAX_PERCENT), 0, UPLOAD_PHASE_MAX_PERCENT);
}

export function computeServerTargetPercent(elapsedServerMs: number, expectedServerMs: number): number {
  if (!Number.isFinite(elapsedServerMs) || elapsedServerMs <= 0) {
    return UPLOAD_PHASE_MAX_PERCENT;
  }
  const safeExpected = Math.max(MIN_SERVER_MS, Number.isFinite(expectedServerMs) ? expectedServerMs : BASE_SERVER_MS);
  if (elapsedServerMs <= safeExpected) {
    const progress = elapsedServerMs / safeExpected;
    return UPLOAD_PHASE_MAX_PERCENT + progress * (PROCESSING_LINEAR_END_PERCENT - UPLOAD_PHASE_MAX_PERCENT);
  }
  const overtimeRatio = (elapsedServerMs - safeExpected) / Math.max(safeExpected, 1500);
  return Math.min(
    PROCESSING_MAX_PERCENT,
    PROCESSING_LINEAR_END_PERCENT +
      (PROCESSING_MAX_PERCENT - PROCESSING_LINEAR_END_PERCENT) * (1 - Math.exp(-overtimeRatio * 0.85))
  );
}

function estimateFormDataFileBytes(formData: FormData): number {
  let total = 0;
  formData.forEach((value) => {
    if (typeof File !== 'undefined' && value instanceof File) {
      total += value.size;
    }
  });
  return total;
}

function fallbackHttpError(status: number): ActionError {
  if (status === 413) {
    return {
      success: false,
      error: 'Ukuran berkas melebihi batas maksimum unggahan.',
      code: 'VALIDATION_ERROR',
    };
  }
  if (status === 401) {
    return {
      success: false,
      error: 'Sesi login telah berakhir. Silakan masuk kembali.',
      code: 'UNAUTHORIZED',
    };
  }
  if (status === 403) {
    return {
      success: false,
      error: 'Anda tidak memiliki akses untuk tindakan ini.',
      code: 'FORBIDDEN',
    };
  }
  if (status === 429) {
    return {
      success: false,
      error: 'Terlalu banyak permintaan unggahan. Silakan coba lagi nanti.',
      code: 'RATE_LIMITED',
    };
  }
  return {
    success: false,
    error: 'Terjadi kesalahan saat mengunggah berkas ke server.',
    code: 'SERVER_ERROR',
  };
}

export function uploadFormDataWithProgress<T>(
  url: string,
  formData: FormData,
  options: UploadWithProgressOptions = {}
): Promise<UploadResult<T>> {
  const {
    onProgress,
    signal,
    fileName,
    uploadingLabel = 'Mengunggah berkas…',
    processingLabel = 'Memproses & menyimpan di server…',
    timeoutMs = DEFAULT_TIMEOUT_MS,
    settleDelayMs = DEFAULT_SETTLE_DELAY_MS,
  } = options;

  const hintedTotal = options.totalBytesHint ?? estimateFormDataFileBytes(formData);

  if (signal?.aborted) {
    return Promise.resolve({
      success: false,
      cancelled: true,
      error: 'Unggahan dibatalkan.',
      code: 'VALIDATION_ERROR',
    });
  }

  return new Promise<UploadResult<T>>((resolve) => {
    const xhr = new XMLHttpRequest();
    let settled = false;
    let tickTimer: ReturnType<typeof setInterval> | null = null;
    let settleTimer: ReturnType<typeof setTimeout> | null = null;

    let lastTime = Date.now();
    let lastLoaded = 0;
    let smoothedSpeed = 0;
    let latestTotal = hintedTotal;
    let latestLoaded = 0;
    let etaSeconds: number | null = null;

    let uploadFinished = false;
    let uploadFinishedAt = 0;
    let rawUploadTarget = 0;
    let displayPercent = 0;
    let expectedServerMs = estimateServerDurationMs(hintedTotal);

    let lastEmittedPercent = -1;
    let lastEmittedPhase: UploadPhase | null = null;
    let lastEmittedLabel: string | undefined;
    let lastEmittedLoaded = -1;

    const clearTimers = () => {
      if (tickTimer !== null) {
        clearInterval(tickTimer);
        tickTimer = null;
      }
      if (settleTimer !== null) {
        clearTimeout(settleTimer);
        settleTimer = null;
      }
    };

    const cleanup = () => {
      clearTimers();
      if (signal) {
        signal.removeEventListener('abort', onAbortSignal);
      }
    };

    const emit = (state: UploadProgressState) => {
      lastEmittedPercent = state.percent;
      lastEmittedPhase = state.phase;
      lastEmittedLabel = state.label;
      lastEmittedLoaded = state.loadedBytes;
      onProgress?.(state);
    };

    const finish = (result: UploadResult<T>) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    const onAbortSignal = () => {
      xhr.abort();
    };

    const emitTick = () => {
      if (settled) {
        clearTimers();
        return;
      }

      const targetPercent = uploadFinished
        ? computeServerTargetPercent(Date.now() - uploadFinishedAt, expectedServerMs)
        : rawUploadTarget;

      // Laju gerak maksimum per tick agar progres mengalir konstan di koneksi cepat maupun lambat.
      const maxStep = clamp(
        (PROCESSING_LINEAR_END_PERCENT / Math.max(MIN_SERVER_MS, expectedServerMs)) * TICK_MS,
        0.45,
        3.5
      );

      if (targetPercent > displayPercent) {
        displayPercent = Math.min(targetPercent, displayPercent + maxStep);
      }

      const roundedPercent = Math.round(displayPercent);
      const phase: UploadPhase = uploadFinished ? 'processing' : 'uploading';
      const label = displayPercent < UPLOAD_PHASE_MAX_PERCENT ? uploadingLabel : processingLabel;

      const changed =
        roundedPercent !== lastEmittedPercent ||
        phase !== lastEmittedPhase ||
        label !== lastEmittedLabel ||
        (!uploadFinished && latestLoaded !== lastEmittedLoaded);

      if (!changed) return;

      emit({
        phase,
        percent: roundedPercent,
        loadedBytes: latestLoaded,
        totalBytes: latestTotal,
        bytesPerSecond: smoothedSpeed,
        etaSeconds: uploadFinished ? null : etaSeconds,
        fileName,
        label,
      });
    };

    if (signal) {
      signal.addEventListener('abort', onAbortSignal, { once: true });
    }

    xhr.open('POST', url, true);
    xhr.withCredentials = true;
    xhr.timeout = timeoutMs;
    xhr.setRequestHeader('Accept', 'application/json');

    emit({
      phase: 'uploading',
      percent: 0,
      loadedBytes: 0,
      totalBytes: latestTotal,
      bytesPerSecond: 0,
      etaSeconds: null,
      fileName,
      label: uploadingLabel,
    });

    xhr.upload.onprogress = (event: ProgressEvent) => {
      if (settled) return;
      const now = Date.now();
      const total = event.lengthComputable && event.total > 0 ? event.total : latestTotal;
      latestTotal = total;
      latestLoaded = event.loaded;
      expectedServerMs = estimateServerDurationMs(total);

      const dtSeconds = Math.max(0.001, (now - lastTime) / 1000);
      const deltaBytes = event.loaded - lastLoaded;
      if (deltaBytes > 0) {
        const instantSpeed = deltaBytes / dtSeconds;
        smoothedSpeed =
          smoothedSpeed === 0
            ? instantSpeed
            : SPEED_EMA_ALPHA * instantSpeed + (1 - SPEED_EMA_ALPHA) * smoothedSpeed;
        lastTime = now;
        lastLoaded = event.loaded;
      }

      const remainingBytes = total > 0 ? Math.max(0, total - event.loaded) : 0;
      etaSeconds = total > 0 && smoothedSpeed > 0 ? remainingBytes / smoothedSpeed : null;
      rawUploadTarget = computeUploadPercent(event.loaded, total);
    };

    xhr.upload.onload = () => {
      if (settled || uploadFinished) return;
      uploadFinished = true;
      uploadFinishedAt = Date.now();
      rawUploadTarget = UPLOAD_PHASE_MAX_PERCENT;
      const finalTotal = Math.max(latestTotal, latestLoaded);
      latestTotal = finalTotal;
      latestLoaded = finalTotal;
      expectedServerMs = estimateServerDurationMs(finalTotal);
      etaSeconds = null;
    };

    xhr.onload = () => {
      if (tickTimer !== null) {
        clearInterval(tickTimer);
        tickTimer = null;
      }

      let parsed: unknown = null;
      try {
        parsed = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        parsed = null;
      }

      if (
        xhr.status >= 200 &&
        xhr.status < 300 &&
        parsed &&
        typeof parsed === 'object' &&
        (parsed as { success?: unknown }).success === true
      ) {
        if (uploadFinishedAt > 0) {
          recordServerDuration(latestTotal, Date.now() - uploadFinishedAt);
        }
        const finalTotal = Math.max(latestTotal, latestLoaded);
        emit({
          phase: 'done',
          percent: 100,
          loadedBytes: finalTotal,
          totalBytes: finalTotal,
          bytesPerSecond: smoothedSpeed,
          etaSeconds: 0,
          fileName,
          label: 'Unggahan selesai',
        });

        if (settleDelayMs > 0) {
          settleTimer = setTimeout(() => {
            settleTimer = null;
            finish(parsed as ActionResult<T>);
          }, settleDelayMs);
        } else {
          finish(parsed as ActionResult<T>);
        }
        return;
      }

      const errorResult: ActionError =
        parsed &&
        typeof parsed === 'object' &&
        (parsed as { success?: unknown }).success === false &&
        typeof (parsed as { error?: unknown }).error === 'string'
          ? (parsed as ActionError)
          : fallbackHttpError(xhr.status);

      emit({
        phase: 'error',
        percent: Math.round(displayPercent),
        loadedBytes: latestLoaded,
        totalBytes: latestTotal,
        bytesPerSecond: 0,
        etaSeconds: null,
        fileName,
        label: errorResult.error,
        errorMessage: errorResult.error,
      });
      finish(errorResult);
    };

    xhr.onerror = () => {
      const errorMessage = 'Koneksi terputus saat mengunggah berkas. Periksa internet lalu coba lagi.';
      emit({
        phase: 'error',
        percent: Math.round(displayPercent),
        loadedBytes: latestLoaded,
        totalBytes: latestTotal,
        bytesPerSecond: 0,
        etaSeconds: null,
        fileName,
        label: errorMessage,
        errorMessage,
      });
      finish({ success: false, error: errorMessage, code: 'SERVER_ERROR' });
    };

    xhr.ontimeout = () => {
      const errorMessage = 'Waktu unggahan habis. Coba ulangi dengan koneksi yang lebih stabil.';
      emit({
        phase: 'error',
        percent: Math.round(displayPercent),
        loadedBytes: latestLoaded,
        totalBytes: latestTotal,
        bytesPerSecond: 0,
        etaSeconds: null,
        fileName,
        label: errorMessage,
        errorMessage,
      });
      finish({ success: false, error: errorMessage, code: 'SERVER_ERROR' });
    };

    xhr.onabort = () => {
      finish({
        success: false,
        cancelled: true,
        error: 'Unggahan dibatalkan.',
        code: 'VALIDATION_ERROR',
      });
    };

    tickTimer = setInterval(emitTick, TICK_MS);
    xhr.send(formData);
  });
}
