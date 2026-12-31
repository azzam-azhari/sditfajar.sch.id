import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  PROCESSING_LINEAR_END_PERCENT,
  PROCESSING_MAX_PERCENT,
  UPLOAD_PHASE_MAX_PERCENT,
  computeServerTargetPercent,
  computeUploadPercent,
  estimateServerDurationMs,
  formatUploadBytes,
  formatUploadEta,
  resetUploadCalibration,
  uploadFormDataWithProgress,
  type UploadProgressState,
} from './upload-with-progress';

class FakeXMLHttpRequest {
  static instances: FakeXMLHttpRequest[] = [];

  method = '';
  url = '';
  async = true;
  withCredentials = false;
  timeout = 0;
  status = 0;
  responseText = '';
  headers: Record<string, string> = {};
  sentBody: unknown = null;

  upload: {
    onprogress: ((e: ProgressEvent) => void) | null;
    onload: (() => void) | null;
  } = { onprogress: null, onload: null };

  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  onabort: (() => void) | null = null;

  constructor() {
    FakeXMLHttpRequest.instances.push(this);
  }

  open(method: string, url: string, async = true) {
    this.method = method;
    this.url = url;
    this.async = async;
  }

  setRequestHeader(key: string, value: string) {
    this.headers[key] = value;
  }

  send(body: unknown) {
    this.sentBody = body;
  }

  abort() {
    this.onabort?.();
  }
}

describe('upload-with-progress helpers', () => {
  beforeEach(() => {
    resetUploadCalibration();
  });

  it('memformat ukuran berkas ke KB / MB', () => {
    expect(formatUploadBytes(0)).toBe('0 KB');
    expect(formatUploadBytes(512)).toBe('1 KB');
    expect(formatUploadBytes(120 * 1024)).toBe('120 KB');
    expect(formatUploadBytes(1.5 * 1024 * 1024)).toBe('1,5 MB');
  });

  it('memformat estimasi waktu (ETA)', () => {
    expect(formatUploadEta(null)).toBeNull();
    expect(formatUploadEta(0.4)).toBe('< 1 dtk lagi');
    expect(formatUploadEta(3.2)).toBe('~4 dtk lagi');
    expect(formatUploadEta(60)).toBe('~1 mnt lagi');
    expect(formatUploadEta(75)).toBe('~1 mnt 15 dtk lagi');
  });

  it('menghitung persentase fase upload seimbang 0–45%', () => {
    expect(computeUploadPercent(0, 1000)).toBe(0);
    expect(computeUploadPercent(500, 1000)).toBe(23);
    expect(computeUploadPercent(1000, 1000)).toBe(UPLOAD_PHASE_MAX_PERCENT);
    expect(computeUploadPercent(1500, 1000)).toBe(UPLOAD_PHASE_MAX_PERCENT);
    expect(computeUploadPercent(100, 0)).toBe(0);
  });

  it('menghitung target persentase fase server linear 45–88% lalu pelambat 88–96%', () => {
    expect(computeServerTargetPercent(0, 2000)).toBe(UPLOAD_PHASE_MAX_PERCENT);
    expect(computeServerTargetPercent(1000, 2000)).toBeCloseTo(66.5, 1);
    expect(computeServerTargetPercent(2000, 2000)).toBe(PROCESSING_LINEAR_END_PERCENT);

    const overtime = computeServerTargetPercent(4000, 2000);
    expect(overtime).toBeGreaterThan(PROCESSING_LINEAR_END_PERCENT);
    expect(overtime).toBeLessThanOrEqual(PROCESSING_MAX_PERCENT);

    const extreme = computeServerTargetPercent(60_000, 2000);
    expect(extreme).toBeLessThanOrEqual(PROCESSING_MAX_PERCENT);
  });

  it('menskalakan estimasi durasi server berdasarkan ukuran berkas', () => {
    const small = estimateServerDurationMs(200 * 1024);
    const large = estimateServerDurationMs(5 * 1024 * 1024);
    expect(large).toBeGreaterThan(small);
  });
});

describe('uploadFormDataWithProgress', () => {
  beforeEach(() => {
    resetUploadCalibration();
    vi.useFakeTimers();
    FakeXMLHttpRequest.instances = [];
    vi.stubGlobal('XMLHttpRequest', FakeXMLHttpRequest);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('bergerak merata tanpa melompat instan ke 91% saat upload jaringan cepat (localhost)', async () => {
    const events: UploadProgressState[] = [];
    const fd = new FormData();
    const promise = uploadFormDataWithProgress<{ id: string }>('/api/uploads/news', fd, {
      fileName: 'cover.webp',
      totalBytesHint: 100 * 1024,
      settleDelayMs: 0,
      onProgress: (s) => events.push(s),
    });

    const xhr = FakeXMLHttpRequest.instances[0];
    expect(xhr.method).toBe('POST');
    expect(xhr.url).toBe('/api/uploads/news');
    expect(xhr.withCredentials).toBe(true);

    // Upload ke server Next.js selesai sangat cepat (20 ms)
    vi.advanceTimersByTime(20);
    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 100 * 1024, total: 100 * 1024 } as ProgressEvent);
    xhr.upload.onload?.();

    // Setelah tick pertama (80 ms), bar TIDAK meloncat ke 91%
    vi.advanceTimersByTime(80);
    expect(events[events.length - 1].percent).toBeLessThan(15);

    // Pada pertengahan proses server (~880 ms), bar bergerak naik secara merata
    vi.advanceTimersByTime(800);
    const midPercent = events[events.length - 1].percent;
    expect(midPercent).toBeGreaterThan(15);
    expect(midPercent).toBeLessThan(70);

    // Lanjut hingga ~1760 ms lalu server merespons sukses
    vi.advanceTimersByTime(880);
    const beforeDonePercent = events[events.length - 1].percent;
    expect(beforeDonePercent).toBeGreaterThan(midPercent);
    expect(beforeDonePercent).toBeLessThanOrEqual(PROCESSING_MAX_PERCENT);

    xhr.status = 200;
    xhr.responseText = JSON.stringify({ success: true, data: { id: 'abc' }, message: 'Berhasil' });
    xhr.onload?.();

    const result = await promise;
    expect(result).toEqual({ success: true, data: { id: 'abc' }, message: 'Berhasil' });
    expect(events[0].percent).toBe(0);
    expect(events[events.length - 1].phase).toBe('done');
    expect(events[events.length - 1].percent).toBe(100);
  });

  it('mengikuti byte jaringan 0–45% di koneksi lambat lalu melanjutkan 45–100% di fase server', async () => {
    const events: UploadProgressState[] = [];
    const fd = new FormData();
    const total = 4 * 1024 * 1024;
    const promise = uploadFormDataWithProgress<{ id: string }>('/api/uploads/sop', fd, {
      fileName: 'sop.pdf',
      totalBytesHint: total,
      settleDelayMs: 0,
      onProgress: (s) => events.push(s),
    });

    const xhr = FakeXMLHttpRequest.instances[0];
    // Kirim 50% byte dalam 2 detik -> target ~23%
    vi.advanceTimersByTime(2000);
    xhr.upload.onprogress?.({ lengthComputable: true, loaded: total * 0.5, total } as ProgressEvent);
    vi.advanceTimersByTime(1600);
    const halfway = events[events.length - 1];
    expect(halfway.phase).toBe('uploading');
    expect(halfway.percent).toBeGreaterThanOrEqual(18);
    expect(halfway.percent).toBeLessThanOrEqual(24);

    // Selesaikan upload byte ke server -> masuk fase processing
    xhr.upload.onprogress?.({ lengthComputable: true, loaded: total, total } as ProgressEvent);
    xhr.upload.onload?.();
    vi.advanceTimersByTime(3000);
    const serverStage = events[events.length - 1];
    expect(serverStage.phase).toBe('processing');
    expect(serverStage.percent).toBeGreaterThan(UPLOAD_PHASE_MAX_PERCENT);
    expect(serverStage.percent).toBeLessThanOrEqual(PROCESSING_MAX_PERCENT);

    xhr.status = 200;
    xhr.responseText = JSON.stringify({ success: true, data: { id: 'sop-1' }, message: 'OK' });
    xhr.onload?.();

    const result = await promise;
    expect(result.success).toBe(true);
    expect(events[events.length - 1].percent).toBe(100);
  });

  it('menahan resolve sebentar sesuai settleDelayMs agar status 100% terlihat', async () => {
    const fd = new FormData();
    let resolved = false;
    const promise = uploadFormDataWithProgress('/api/uploads/school-logo', fd, {
      settleDelayMs: 260,
    }).then((res) => {
      resolved = true;
      return res;
    });

    const xhr = FakeXMLHttpRequest.instances[0];
    xhr.status = 200;
    xhr.responseText = JSON.stringify({ success: true, data: { logo_url: 'x' } });
    xhr.onload?.();

    expect(resolved).toBe(false);
    vi.advanceTimersByTime(260);
    await promise;
    expect(resolved).toBe(true);
  });

  it('mengembalikan fieldErrors dari server saat validasi gagal', async () => {
    const fd = new FormData();
    const promise = uploadFormDataWithProgress('/api/uploads/sop', fd);
    const xhr = FakeXMLHttpRequest.instances[0];

    xhr.status = 400;
    xhr.responseText = JSON.stringify({
      success: false,
      error: 'Data tidak valid.',
      fieldErrors: { code: ['Kode wajib diisi'] },
      code: 'VALIDATION_ERROR',
    });
    xhr.onload?.();

    const result = await promise;
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe('Data tidak valid.');
      expect(result.fieldErrors?.code).toEqual(['Kode wajib diisi']);
    }
  });

  it('menangani respons non-JSON (HTTP 413) dengan pesan ramah', async () => {
    const fd = new FormData();
    const promise = uploadFormDataWithProgress('/api/uploads/lms-material', fd);
    const xhr = FakeXMLHttpRequest.instances[0];

    xhr.status = 413;
    xhr.responseText = 'Request Entity Too Large';
    xhr.onload?.();

    const result = await promise;
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toMatch(/melebihi batas/i);
    }
  });

  it('menangani kegagalan jaringan', async () => {
    const fd = new FormData();
    const promise = uploadFormDataWithProgress('/api/uploads/payment-proof', fd);
    const xhr = FakeXMLHttpRequest.instances[0];
    xhr.onerror?.();

    const result = await promise;
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toMatch(/koneksi terputus/i);
    }
  });

  it('membatalkan unggahan melalui AbortSignal', async () => {
    const controller = new AbortController();
    const fd = new FormData();
    const promise = uploadFormDataWithProgress('/api/uploads/excel-import', fd, {
      signal: controller.signal,
    });
    controller.abort();

    const result = await promise;
    expect(result.success).toBe(false);
    expect(result.cancelled).toBe(true);
  });
});
