'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import jsQR from 'jsqr';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  ClockAlert,
  History,
  IdCard,
  Keyboard,
  Loader2,
  LogIn,
  LogOut,
  Maximize2,
  Minimize2,
  Pencil,
  QrCode,
  RefreshCcw,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { DatePicker } from '@/components/common/date-picker';
import { TimePicker } from '@/components/common/time-picker';

import {
  deleteQrAttendanceAction,
  scanStudentQrAction,
  updateQrAttendanceTimeAction,
  updateQrCheckInDeadlineAction,
  type QrScanResult,
} from '@/actions/qr-attendance.actions';
import { SCHOOL_TIME_ZONE } from '@/lib/date';

export interface QrAttendanceRow {
  id: string;
  studentId: string;
  studentName: string;
  nis: string;
  avatarUrl: string | null;
  classroomId: string | null;
  classroomName: string | null;
  attendanceDate: string;
  checkInAt: string | null;
  checkInTime: string | null;
  checkInStatus: 'on_time' | 'late' | null;
  checkOutAt: string | null;
  checkOutTime: string | null;
  notes?: string | null;
}

interface QrAttendanceClientProps {
  school: {
    name: string;
    logoUrl: string | null;
  };
  selectedDate: string;
  todayDate: string;
  initialDeadline: string;
  canManageSettings: boolean;
  classrooms: Array<{ id: string; name: string }>;
  initialRecords: QrAttendanceRow[];
}

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

interface BarcodeDetectorCtor {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
}

function getJakartaClockString(): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: SCHOOL_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());
}

function getJakartaDateLabel(): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: SCHOOL_TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
}

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'S'
  );
}

/**
 * Peregangan kontras grayscale cepat (min/max linear stretch) di tempat pada piksel ROI.
 * Membantu kamera USB yang buram, grainy, atau minim cahaya langsung membaca QR Code.
 */
function boostContrastInPlace(data: Uint8ClampedArray): void {
  let min = 255;
  let max = 0;
  for (let i = 0; i < data.length; i += 4) {
    const lum = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
    if (lum < min) min = lum;
    if (lum > max) max = lum;
  }
  const range = max - min;
  if (range < 18) return;
  const scale = 255 / range;
  for (let i = 0; i < data.length; i += 4) {
    const lum = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
    const stretched = Math.max(0, Math.min(255, Math.round((lum - min) * scale)));
    // Soft threshold push agar hitam-putih QR makin tegas
    const v = stretched < 96 ? Math.round(stretched * 0.5) : stretched > 168 ? Math.min(255, Math.round(255 - (255 - stretched) * 0.5)) : stretched;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
  }
}

function playFeedbackTone(kind: 'success' | 'late' | 'warning' | 'error') {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === 'success') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1174, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.start();
      osc.stop(ctx.currentTime + 0.24);
    } else if (kind === 'late') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      osc.frequency.setValueAtTime(420, ctx.currentTime + 0.11);
      gain.gain.setValueAtTime(0.16, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(kind === 'warning' ? 320 : 210, ctx.currentTime);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc.start();
      osc.stop(ctx.currentTime + 0.26);
    }
  } catch {
    // Abaikan jika browser memblokir audio otomatis
  }
}

export function QrAttendanceClient({
  school,
  selectedDate,
  todayDate,
  initialDeadline,
  canManageSettings,
  classrooms,
  initialRecords,
}: QrAttendanceClientProps) {
  const router = useRouter();
  const [deadline, setDeadline] = React.useState(initialDeadline);
  const [deadlineDraft, setDeadlineDraft] = React.useState(initialDeadline);
  const [deadlineDialogOpen, setDeadlineDialogOpen] = React.useState(false);

  const [mode, setMode] = React.useState<'check_in' | 'check_out'>('check_in');
  const [soundEnabled, setSoundEnabled] = React.useState(true);
  const [clock, setClock] = React.useState<string>('--:--:--');
  const [dateLabel, setDateLabel] = React.useState<string>('');

  const [isNativeFullscreen, setIsNativeFullscreen] = React.useState(false);
  const [isPseudoFullscreen, setIsPseudoFullscreen] = React.useState(false);
  const isFullscreen = isNativeFullscreen || isPseudoFullscreen;

  const [manualInput, setManualInput] = React.useState('');
  const [isScanning, setIsScanning] = React.useState(false);
  const [cameraActive, setCameraActive] = React.useState(false);
  const [facingMode, setFacingMode] = React.useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = React.useState<string | null>(null);
  const [cameras, setCameras] = React.useState<Array<{ deviceId: string; label: string }>>([]);
  const [selectedCameraId, setSelectedCameraId] = React.useState<string>('auto');
  const [isRefreshingCameras, setIsRefreshingCameras] = React.useState(false);

  const [lastResult, setLastResult] = React.useState<{
    key: number;
    result: QrScanResult | null;
    error: string | null;
    message: string;
  } | null>(null);

  const [search, setSearch] = React.useState('');
  const [classroomFilter, setClassroomFilter] = React.useState('all');
  const [statusFilter, setStatusFilter] = React.useState('all');

  const [isSavingDeadline, startSavingDeadline] = React.useTransition();
  const [isSavingEdit, startSavingEdit] = React.useTransition();
  const [editingRow, setEditingRow] = React.useState<QrAttendanceRow | null>(null);
  const [editCheckIn, setEditCheckIn] = React.useState('');
  const [editCheckOut, setEditCheckOut] = React.useState('');
  const [editNotes, setEditNotes] = React.useState('');
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [scanFlash, setScanFlash] = React.useState<'success' | 'late' | 'warning' | 'error' | null>(null);
  const [liveOverrides, setLiveOverrides] = React.useState<Map<string, QrAttendanceRow>>(new Map());
  const [deletedIds, setDeletedIds] = React.useState<Set<string>>(new Set());
  const flashTimerRef = React.useRef<number | null>(null);

  const triggerScanFlash = React.useCallback((kind: 'success' | 'late' | 'warning' | 'error') => {
    setScanFlash(kind);
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = window.setTimeout(() => {
      setScanFlash(null);
      flashTimerRef.current = null;
    }, 650);
  }, []);

  // Gabungkan data awal SSR dengan hasil scan live (0 ms delay, bebas setState di useEffect)
  const records = React.useMemo<QrAttendanceRow[]>(() => {
    const merged = new Map<string, QrAttendanceRow>();
    initialRecords.forEach((row) => {
      if (!deletedIds.has(row.id)) merged.set(row.studentId, row);
    });
    const freshFirst: QrAttendanceRow[] = [];
    liveOverrides.forEach((row) => {
      if (!deletedIds.has(row.id)) {
        merged.delete(row.studentId);
        freshFirst.push(row);
      }
    });
    return [...freshFirst.reverse(), ...Array.from(merged.values())];
  }, [initialRecords, liveOverrides, deletedIds]);

  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const cooldownRef = React.useRef<Map<string, number>>(new Map());
  const busyRef = React.useRef(false);
  const modeRef = React.useRef(mode);
  const soundRef = React.useRef(soundEnabled);

  React.useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  React.useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  // Jam & tanggal WIB real-time (client-only agar bebas hydration mismatch)
  React.useEffect(() => {
    const update = () => {
      setClock(getJakartaClockString());
      setDateLabel(getJakartaDateLabel());
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);

  // Sinkronisasi event Fullscreen API
  React.useEffect(() => {
    const getFsElement = () =>
      document.fullscreenElement ||
      (document as Document & { webkitFullscreenElement?: Element | null }).webkitFullscreenElement ||
      null;

    const onFsChange = () => {
      setIsNativeFullscreen(getFsElement() === stageRef.current);
    };

    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  // Kunci scroll & pintasan Escape saat pseudo-fullscreen aktif
  React.useEffect(() => {
    if (!isPseudoFullscreen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsPseudoFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isPseudoFullscreen]);

  const handleToggleFullscreen = async () => {
    const el = stageRef.current as
      | (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void })
      | null;
    if (!el) return;

    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };

    const currentFs = doc.fullscreenElement || doc.webkitFullscreenElement || null;

    if (currentFs === el || isPseudoFullscreen) {
      setIsPseudoFullscreen(false);
      if (currentFs === el) {
        try {
          if (doc.exitFullscreen) await doc.exitFullscreen();
          else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
        } catch {
          // Abaikan error keluar fullscreen
        }
      }
      return;
    }

    try {
      if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
      } else {
        setIsPseudoFullscreen(true);
      }
    } catch {
      setIsPseudoFullscreen(true);
    }
  };

  const refreshCameras = React.useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    setIsRefreshingCameras(true);
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices
        .filter((d) => d.kind === 'videoinput' && d.deviceId)
        .map((d, index) => ({
          deviceId: d.deviceId,
          label: d.label.trim() || `Kamera ${index + 1}`,
        }));
      setCameras(videoInputs);
      setSelectedCameraId((prev) =>
        prev !== 'auto' && !videoInputs.some((c) => c.deviceId === prev) ? 'auto' : prev
      );
    } catch {
      // Abaikan jika browser menolak enumerasi perangkat
    } finally {
      setIsRefreshingCameras(false);
    }
  }, []);

  // Deteksi kamera perangkat saat mount & ketika kamera USB dicolok/dicabut
  React.useEffect(() => {
    let cancelled = false;
    const media = navigator.mediaDevices;
    if (!media?.enumerateDevices) return undefined;

    const loadDevices = async () => {
      try {
        const devices = await media.enumerateDevices();
        if (cancelled) return;
        const videoInputs = devices
          .filter((d) => d.kind === 'videoinput' && d.deviceId)
          .map((d, index) => ({
            deviceId: d.deviceId,
            label: d.label.trim() || `Kamera ${index + 1}`,
          }));
        setCameras(videoInputs);
        setSelectedCameraId((prev) =>
          prev !== 'auto' && !videoInputs.some((c) => c.deviceId === prev) ? 'auto' : prev
        );
      } catch {
        // Abaikan jika browser menolak enumerasi perangkat
      }
    };

    void loadDevices();
    if (!media.addEventListener) return () => { cancelled = true; };

    const handleDeviceChange = () => {
      void loadDevices();
    };
    media.addEventListener('devicechange', handleDeviceChange);
    return () => {
      cancelled = true;
      media.removeEventListener('devicechange', handleDeviceChange);
    };
  }, []);

  const stopCamera = React.useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const processScan = React.useCallback(
    async (rawPayload: string, fromCamera: boolean) => {
      const cleaned = rawPayload.trim();
      if (!cleaned) return;
      if (busyRef.current) return;

      const nowMs = Date.now();
      const prevScan = cooldownRef.current.get(cleaned) ?? 0;
      if (fromCamera && nowMs - prevScan < 3000) {
        return;
      }
      cooldownRef.current.set(cleaned, nowMs);

      busyRef.current = true;
      setIsScanning(true);
      try {
        const res = await scanStudentQrAction({
          payload: cleaned,
          mode: modeRef.current,
        });

        if (!res.success) {
          setLastResult({ key: nowMs, result: null, error: res.error, message: res.error });
          toast.error(res.error);
          triggerScanFlash('error');
          if (soundRef.current) playFeedbackTone('error');
          return;
        }

        const { data, message } = res;
        const statusMessage = message ?? 'Absensi berhasil dicatat.';
        setLastResult({ key: nowMs, result: data, error: null, message: statusMessage });

        // Update instan tabel, counter, & feed Kiosk tanpa menunggu reload halaman
        if (data.attendanceDate === selectedDate) {
          setLiveOverrides((prev) => {
            const next = new Map(prev);
            next.delete(data.record.studentId);
            next.set(data.record.studentId, data.record);
            return next;
          });
          setDeletedIds((prev) => {
            if (!prev.has(data.record.id)) return prev;
            const next = new Set(prev);
            next.delete(data.record.id);
            return next;
          });
        }

        if (data.outcome === 'checked_in_on_time' || data.outcome === 'checked_out') {
          toast.success(statusMessage);
          triggerScanFlash('success');
          if (soundRef.current) playFeedbackTone('success');
        } else if (data.outcome === 'checked_in_late') {
          toast.warning(statusMessage);
          triggerScanFlash('late');
          if (soundRef.current) playFeedbackTone('late');
        } else {
          toast.info(statusMessage);
          triggerScanFlash('warning');
          if (soundRef.current) playFeedbackTone('warning');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal memproses scan QR.';
        setLastResult({ key: nowMs, result: null, error: msg, message: msg });
        toast.error(msg);
        triggerScanFlash('error');
        if (soundRef.current) playFeedbackTone('error');
      } finally {
        busyRef.current = false;
        setIsScanning(false);
      }
    },
    [selectedDate, triggerScanFlash]
  );

  // Hidupkan kamera & loop decoder dual-engine super cepat (BarcodeDetector + Multi-Pass jsQR ROI)
  React.useEffect(() => {
    if (!cameraActive) return undefined;

    let cancelled = false;
    let rafId = 0;
    let lastDecodeTime = 0;
    let passIndex = 0;
    let detector: BarcodeDetectorLike | null = null;

    const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor })
      .BarcodeDetector;
    if (Detector) {
      try {
        detector = new Detector({ formats: ['qr_code'] });
      } catch {
        detector = null;
      }
    }

    const startStream = async () => {
      try {
        setCameraError(null);
        let stream: MediaStream;
        const baseVideoOpts: MediaTrackConstraints = {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30 },
        };
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video:
              selectedCameraId !== 'auto'
                ? { ...baseVideoOpts, deviceId: { exact: selectedCameraId } }
                : { ...baseVideoOpts, facingMode: { ideal: facingMode } },
            audio: false,
          });
        } catch (firstErr) {
          // Fallback jika deviceId terpilih tidak lagi tersedia
          if (
            selectedCameraId !== 'auto' &&
            firstErr instanceof Error &&
            firstErr.name === 'OverconstrainedError'
          ) {
            setSelectedCameraId('auto');
            stream = await navigator.mediaDevices.getUserMedia({
              video: { ...baseVideoOpts, facingMode: { ideal: facingMode } },
              audio: false,
            });
          } else {
            throw firstErr;
          }
        }
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        // Aktifkan continuous autofocus bila kamera mendukung (webcam USB modern / kamera HP)
        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack?.getCapabilities) {
          try {
            const caps = videoTrack.getCapabilities() as MediaTrackCapabilities & {
              focusMode?: string[];
            };
            if (caps.focusMode?.includes('continuous')) {
              await videoTrack.applyConstraints({
                advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet],
              });
            }
          } catch {
            // Abaikan jika driver kamera tidak mengizinkan perubahan focusMode
          }
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        // Segarkan label kamera setelah izin diberikan browser
        void refreshCameras();
        rafId = requestAnimationFrame(scanLoop);
      } catch (err) {
        if (!cancelled) {
          setCameraError(
            err instanceof Error
              ? `Tidak dapat membuka kamera: ${err.message}. Pastikan izin kamera diizinkan atau gunakan scanner USB / input manual.`
              : 'Tidak dapat membuka kamera perangkat.'
          );
          setCameraActive(false);
        }
      }
    };

    const scanLoop = async (timestamp: number) => {
      if (cancelled) return;
      const video = videoRef.current;
      if (video && video.readyState >= 2 && !busyRef.current && timestamp - lastDecodeTime >= 65) {
        lastDecodeTime = timestamp;
        try {
          let detectedValue: string | null = null;

          // 1. Native BarcodeDetector (tercepat di Chrome/Edge/Android)
          if (detector) {
            const barcodes = await detector.detect(video);
            detectedValue = barcodes[0]?.rawValue ?? null;
          }

          // 2. Fallback / pendamping jsQR multi-pass (Center ROI Auto-Contrast, Center ROI Raw, Full Frame)
          if (!detectedValue) {
            const canvas = canvasRef.current;
            const vw = video.videoWidth;
            const vh = video.videoHeight;
            if (canvas && vw > 0 && vh > 0) {
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                const currentPass = passIndex % 3;
                passIndex += 1;

                if (currentPass === 0 || currentPass === 1) {
                  // Center ROI square crop (68% sisi terpendek) -> QR jauh lebih besar & fokus
                  const cropSize = Math.round(Math.min(vw, vh) * 0.68);
                  const sx = Math.round((vw - cropSize) / 2);
                  const sy = Math.round((vh - cropSize) / 2);
                  const target = 440;
                  if (canvas.width !== target || canvas.height !== target) {
                    canvas.width = target;
                    canvas.height = target;
                  }
                  ctx.drawImage(video, sx, sy, cropSize, cropSize, 0, 0, target, target);
                  const imageData = ctx.getImageData(0, 0, target, target);
                  if (currentPass === 0) {
                    boostContrastInPlace(imageData.data);
                  }
                  const code = jsQR(imageData.data, target, target, {
                    inversionAttempts: 'attemptBoth',
                  });
                  detectedValue = code?.data ?? null;
                } else {
                  // Pass 2: Full frame untuk QR yang agak meleset dari tengah
                  const fw = Math.min(vw, 640);
                  const fh = Math.round((vh / vw) * fw);
                  if (canvas.width !== fw || canvas.height !== fh) {
                    canvas.width = fw;
                    canvas.height = fh;
                  }
                  ctx.drawImage(video, 0, 0, fw, fh);
                  const imageData = ctx.getImageData(0, 0, fw, fh);
                  const code = jsQR(imageData.data, fw, fh, {
                    inversionAttempts: 'attemptBoth',
                  });
                  detectedValue = code?.data ?? null;
                }
              }
            }
          }

          if (detectedValue) {
            void processScan(detectedValue, true);
          }
        } catch {
          // Abaikan error frame sementara
        }
      }
      rafId = requestAnimationFrame(scanLoop);
    };

    void startStream();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [cameraActive, facingMode, selectedCameraId, processScan, refreshCameras]);

  React.useEffect(() => {
    return () => {
      stopCamera();
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, [stopCamera]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = manualInput.trim();
    if (!val) return;
    setManualInput('');
    void processScan(val, false);
  };

  const handleSaveDeadline = () => {
    startSavingDeadline(async () => {
      const res = await updateQrCheckInDeadlineAction(deadlineDraft);
      if (res.success) {
        setDeadline(res.data.deadline);
        setDeadlineDialogOpen(false);
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const openEditDialog = (row: QrAttendanceRow) => {
    setEditingRow(row);
    setEditCheckIn(row.checkInTime ?? '');
    setEditCheckOut(row.checkOutTime ?? '');
    setEditNotes(row.notes ?? '');
  };

  const handleSaveEdit = () => {
    if (!editingRow) return;
    startSavingEdit(async () => {
      const res = await updateQrAttendanceTimeAction({
        id: editingRow.id,
        checkInTime: editCheckIn.trim() || null,
        checkOutTime: editCheckOut.trim() || null,
        notes: editNotes.trim() || null,
      });
      if (res.success) {
        setLiveOverrides((prev) => {
          const next = new Map(prev);
          next.delete(res.data.studentId);
          next.set(res.data.studentId, res.data);
          return next;
        });
        toast.success(res.message);
        setEditingRow(null);
      } else {
        toast.error(res.error);
      }
    });
  };

  const handleDeleteRecord = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await deleteQrAttendanceAction(id);
      if (res.success) {
        setDeletedIds((prev) => new Set(prev).add(id));
        toast.success(res.message);
      } else {
        toast.error(res.error);
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleDateChange = (newDate: string) => {
    if (!newDate) return;
    router.push(`/dashboard/absensi-qr?tanggal=${encodeURIComponent(newDate)}`);
  };

  const stats = React.useMemo(() => {
    const total = records.length;
    const onTime = records.filter((r) => r.checkInStatus === 'on_time').length;
    const late = records.filter((r) => r.checkInStatus === 'late').length;
    const checkedOut = records.filter((r) => Boolean(r.checkOutAt)).length;
    const notCheckedOut = records.filter((r) => Boolean(r.checkInAt) && !r.checkOutAt).length;
    return { total, onTime, late, checkedOut, notCheckedOut };
  }, [records]);

  const filteredRecords = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (classroomFilter !== 'all' && r.classroomId !== classroomFilter) return false;
      if (statusFilter === 'on_time' && r.checkInStatus !== 'on_time') return false;
      if (statusFilter === 'late' && r.checkInStatus !== 'late') return false;
      if (statusFilter === 'checked_out' && !r.checkOutAt) return false;
      if (statusFilter === 'not_checked_out' && !(r.checkInAt && !r.checkOutAt)) return false;
      if (!q) return true;
      return (
        r.studentName.toLowerCase().includes(q) ||
        r.nis.toLowerCase().includes(q) ||
        (r.classroomName ?? '').toLowerCase().includes(q)
      );
    });
  }, [records, search, classroomFilter, statusFilter]);

  const recentFeed = React.useMemo(() => records.slice(0, 5), [records]);

  const isCheckIn = mode === 'check_in';
  const accentCornerClass = isCheckIn ? 'border-emerald-400' : 'border-sky-400';
  const accentLaserClass = isCheckIn
    ? 'bg-emerald-400 shadow-[0_0_16px_2px_rgba(52,211,153,0.9)]'
    : 'bg-sky-400 shadow-[0_0_16px_2px_rgba(56,189,248,0.9)]';

  const renderLastScanContent = (kioskMode: boolean) => {
    if (!lastResult) {
      return (
        <div
          className={`flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed p-8 text-center ${
            kioskMode
              ? 'border-white/15 bg-white/[0.03] text-slate-300'
              : 'border-border bg-muted/20 text-muted-foreground'
          }`}
        >
          <div
            className={`mb-4 flex size-16 items-center justify-center rounded-2xl ${
              isCheckIn
                ? 'bg-emerald-500/15 text-emerald-500'
                : 'bg-sky-500/15 text-sky-500'
            }`}
          >
            <QrCode className="size-8" />
          </div>
          <p className={`font-semibold ${kioskMode ? 'text-lg text-white' : 'text-sm text-foreground'}`}>
            Siap Memindai QR Code Siswa
          </p>
          <p className={`mt-1.5 max-w-xs ${kioskMode ? 'text-sm text-slate-400' : 'text-xs'}`}>
            Arahkan kartu pelajar ke kamera atau scan memakai alat USB. Mode aktif:{' '}
            <span className={`font-semibold ${isCheckIn ? 'text-emerald-400' : 'text-sky-400'}`}>
              {isCheckIn ? `Masuk (≤ ${deadline} WIB)` : 'Pulang'}
            </span>
          </p>
        </div>
      );
    }

    if (lastResult.error) {
      return (
        <div
          key={lastResult.key}
          className={`animate-in fade-in zoom-in-95 duration-300 flex flex-1 flex-col items-center justify-center rounded-2xl border p-6 text-center space-y-3 ${
            kioskMode
              ? 'border-rose-500/40 bg-rose-500/15 text-rose-100'
              : 'border-destructive/40 bg-destructive/10'
          }`}
        >
          <div className="flex size-16 items-center justify-center rounded-full bg-rose-500/20 text-rose-500">
            <AlertTriangle className="size-8" />
          </div>
          <p className={`font-bold ${kioskMode ? 'text-2xl text-rose-200' : 'text-base text-destructive'}`}>
            Scan Ditolak
          </p>
          <p className={`${kioskMode ? 'text-sm text-rose-100/90' : 'text-xs text-foreground/80'}`}>
            {lastResult.error}
          </p>
        </div>
      );
    }

    if (!lastResult.result) return null;

    const r = lastResult.result;
    const initials = getInitials(r.student.name);
    const toneClass =
      r.outcome === 'checked_in_on_time' || r.outcome === 'checked_out'
        ? kioskMode
          ? 'border-emerald-400/40 bg-emerald-500/15'
          : 'border-emerald-500/35 bg-emerald-500/10'
        : r.outcome === 'checked_in_late'
          ? kioskMode
            ? 'border-amber-400/45 bg-amber-500/15'
            : 'border-amber-500/40 bg-amber-500/10'
          : kioskMode
            ? 'border-sky-400/40 bg-sky-500/15'
            : 'border-sky-500/35 bg-sky-500/10';

    const ringClass =
      r.outcome === 'checked_in_on_time' || r.outcome === 'checked_out'
        ? 'ring-emerald-400'
        : r.outcome === 'checked_in_late'
          ? 'ring-amber-400'
          : 'ring-sky-400';

    const badgeClass =
      r.outcome === 'checked_in_on_time'
        ? 'bg-emerald-600 text-white'
        : r.outcome === 'checked_in_late'
          ? 'bg-amber-500 text-white'
          : r.outcome === 'checked_out'
            ? 'bg-blue-600 text-white'
            : 'bg-sky-600 text-white';

    const badgeText =
      r.outcome === 'checked_in_on_time'
        ? 'Tepat Waktu'
        : r.outcome === 'checked_in_late'
          ? `Terlambat ${r.lateMinutes} Menit`
          : r.outcome === 'checked_out'
            ? 'Pulang Tercatat'
            : r.outcome === 'already_checked_in'
              ? 'Sudah Absen Masuk'
              : 'Sudah Absen Pulang';

    return (
      <div
        key={lastResult.key}
        className={`animate-in fade-in zoom-in-95 duration-300 flex flex-1 flex-col items-center justify-center rounded-2xl border p-6 text-center space-y-4 ${toneClass}`}
      >
        <Avatar
          className={`${kioskMode ? 'size-24 sm:size-28' : 'size-20'} ring-4 ${ringClass} shadow-xl`}
        >
          <AvatarImage src={r.student.avatarUrl ?? undefined} alt={r.student.name} />
          <AvatarFallback
            className={`${kioskMode ? 'text-2xl bg-slate-800 text-white' : 'text-lg'} font-bold`}
          >
            {initials}
          </AvatarFallback>
        </Avatar>

        <div className="space-y-1.5">
          <Badge className={`${kioskMode ? 'text-sm px-4 py-1' : 'text-xs px-3 py-0.5'} ${badgeClass}`}>
            {badgeText}
          </Badge>
          <h3
            className={`font-bold tracking-tight pt-1 ${
              kioskMode ? 'text-2xl sm:text-3xl text-white' : 'text-lg text-foreground'
            }`}
          >
            {r.student.name}
          </h3>
          <p
            className={`font-mono ${
              kioskMode ? 'text-sm text-slate-300' : 'text-xs text-muted-foreground'
            }`}
          >
            NIS: {r.student.nis} • {r.student.classroomName || 'Belum Ada Kelas'}
          </p>
        </div>

        <div
          className={`grid w-full grid-cols-2 gap-3 rounded-xl border p-3.5 ${
            kioskMode
              ? 'border-white/10 bg-slate-950/60 text-white'
              : 'border-border bg-background/80'
          }`}
        >
          <div>
            <p className={`text-[11px] ${kioskMode ? 'text-slate-400' : 'text-muted-foreground'}`}>
              Jam Masuk
            </p>
            <p className={`font-mono font-bold ${kioskMode ? 'text-lg text-emerald-300' : 'text-sm'}`}>
              {r.checkInTime ? `${r.checkInTime} WIB` : '-'}
            </p>
          </div>
          <div>
            <p className={`text-[11px] ${kioskMode ? 'text-slate-400' : 'text-muted-foreground'}`}>
              Jam Pulang
            </p>
            <p className={`font-mono font-bold ${kioskMode ? 'text-lg text-sky-300' : 'text-sm'}`}>
              {r.checkOutTime ? `${r.checkOutTime} WIB` : '-'}
            </p>
          </div>
        </div>

        <p className={`text-xs ${kioskMode ? 'text-slate-300' : 'text-muted-foreground'}`}>
          {lastResult.message}
        </p>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Banner Header Mode Normal */}
      <Card className="overflow-hidden border-primary/15 bg-gradient-to-r from-primary/[0.06] via-background to-emerald-500/[0.06]">
        <CardContent className="p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <Avatar className="size-11 rounded-xl border bg-background shadow-sm">
              <AvatarImage src={school.logoUrl ?? undefined} alt={school.name} className="object-contain p-1" />
              <AvatarFallback className="rounded-xl bg-primary/10 text-primary font-bold text-xs">
                {getInitials(school.name)}
              </AvatarFallback>
            </Avatar>
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-2xl font-extrabold tracking-tight text-foreground">
                  {clock}
                </span>
                <Badge variant="outline" className="font-mono text-[11px] font-semibold">
                  WIB
                </Badge>
                <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[11px]">
                  <Clock className="mr-1 size-3" />
                  Batas Masuk {deadline} WIB
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {school.name}
                {dateLabel ? ` • ${dateLabel}` : ''}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <Button
              type="button"
              size="sm"
              onClick={handleToggleFullscreen}
              className="h-9 text-xs bg-gradient-to-r from-slate-900 to-slate-700 text-white hover:from-slate-800 hover:to-slate-600 dark:from-primary dark:to-blue-600"
            >
              <Maximize2 className="mr-1.5 size-3.5" />
              Full Screen
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-9 text-xs"
              onClick={() => setSoundEnabled((prev) => !prev)}
            >
              {soundEnabled ? <Volume2 className="mr-1.5 size-3.5" /> : <VolumeX className="mr-1.5 size-3.5" />}
              {soundEnabled ? 'Suara' : 'Bisu'}
            </Button>

            {canManageSettings && (
              <>
                <Dialog open={deadlineDialogOpen} onOpenChange={setDeadlineDialogOpen}>
                  <DialogTrigger asChild>
                    <Button size="sm" variant="outline" className="h-9 text-xs">
                      <Settings2 className="mr-1.5 size-3.5" />
                      Atur Jam
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                      <DialogTitle>Batas Jam Masuk Kelas</DialogTitle>
                      <DialogDescription className="text-xs">
                        Siswa yang memindai QR setelah jam ini akan ditandai Terlambat (WIB).
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2 py-2">
                      <Label htmlFor="deadlineInput" className="text-xs">
                        Jam Masuk (HH:MM)
                      </Label>
                      <TimePicker
                        id="deadlineInput"
                        value={deadlineDraft}
                        onChange={setDeadlineDraft}
                      />
                    </div>
                    <DialogFooter>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setDeadlineDialogOpen(false)}
                      >
                        Batal
                      </Button>
                      <Button size="sm" onClick={handleSaveDeadline} disabled={isSavingDeadline}>
                        {isSavingDeadline && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                        Simpan
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>

                <Button asChild size="sm" variant="secondary" className="h-9 text-xs">
                  <Link href="/dashboard/admin/id-card-siswa">
                    <IdCard className="mr-1.5 size-3.5" />
                    ID Card & QR
                  </Link>
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/*
        STAGE PERSISTEN (Normal ↔ Full Screen Kiosk)
        Elemen <video ref={videoRef} /> selalu terpasang di dalam stageRef ini agar
        berpindah ke/dari Full Screen TIDAK memutus aliran kamera.
      */}
      <div
        ref={stageRef}
        className={
          isFullscreen
            ? `flex flex-col bg-slate-950 text-slate-50 ${
                isPseudoFullscreen
                  ? 'fixed inset-0 z-50 h-[100dvh] w-screen'
                  : 'h-[100dvh] w-screen'
              } overflow-y-auto lg:overflow-hidden relative`
            : 'relative'
        }
      >
        {/* Ambient Radial Glow khusus mode Full Screen */}
        {isFullscreen && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
              isCheckIn
                ? 'bg-[radial-gradient(circle_at_15%_15%,rgba(16,185,129,0.18),transparent_45%),radial-gradient(circle_at_85%_85%,rgba(59,130,246,0.12),transparent_50%)]'
                : 'bg-[radial-gradient(circle_at_15%_15%,rgba(56,189,248,0.2),transparent_45%),radial-gradient(circle_at_85%_85%,rgba(99,102,241,0.14),transparent_50%)]'
            }`}
          />
        )}

        {/* Top Bar Kiosk (hanya tampil saat Full Screen) */}
        {isFullscreen && (
          <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-slate-950/75 px-4 py-3 backdrop-blur-md sm:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar className="size-10 rounded-xl border border-white/15 bg-white/95 shadow">
                <AvatarImage src={school.logoUrl ?? undefined} alt={school.name} className="object-contain p-1" />
                <AvatarFallback className="rounded-xl bg-slate-800 text-white font-bold text-xs">
                  {getInitials(school.name)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white sm:text-base">{school.name}</p>
                <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <Sparkles className="size-3 text-emerald-400" />
                  Kiosk Absensi QR Murid • Batas Masuk {deadline} WIB
                </p>
              </div>
            </div>

            <div className="order-3 flex w-full items-center justify-center gap-3 sm:order-2 sm:w-auto sm:flex-col sm:gap-0">
              <span className="font-mono text-2xl font-extrabold tracking-tight text-white sm:text-3xl lg:text-4xl">
                {clock} <span className="text-sm font-semibold text-slate-400 sm:text-base">WIB</span>
              </span>
              {dateLabel && (
                <span className="text-[11px] text-slate-400 sm:text-xs">{dateLabel}</span>
              )}
            </div>

            <div className="order-2 flex items-center gap-2 sm:order-3">
              <div className="hidden sm:flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 p-1">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className={`h-8 px-3 text-xs ${
                    isCheckIn
                      ? 'bg-emerald-600 text-white hover:bg-emerald-600 hover:text-white'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                  onClick={() => setMode('check_in')}
                >
                  <LogIn className="mr-1.5 size-3.5" />
                  Masuk
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className={`h-8 px-3 text-xs ${
                    !isCheckIn
                      ? 'bg-blue-600 text-white hover:bg-blue-600 hover:text-white'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                  onClick={() => setMode('check_out')}
                >
                  <LogOut className="mr-1.5 size-3.5" />
                  Pulang
                </Button>
              </div>

              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-9 border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15 hover:text-white"
                onClick={() => setSoundEnabled((prev) => !prev)}
                title={soundEnabled ? 'Bisukan suara' : 'Aktifkan suara'}
              >
                {soundEnabled ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
              </Button>

              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-9 border border-white/15 bg-white/10 text-white hover:bg-white/20 hover:text-white text-xs"
                onClick={handleToggleFullscreen}
              >
                <Minimize2 className="mr-1.5 size-3.5" />
                Keluar
              </Button>
            </div>
          </header>
        )}

        {/* Main Split Grid (Normal Card Layout ↔ Fullscreen Kiosk Split) */}
        <div
          className={
            isFullscreen
              ? 'relative z-10 grid flex-1 grid-cols-1 gap-4 p-4 sm:p-6 lg:grid-cols-12 lg:overflow-hidden'
              : 'grid grid-cols-1 gap-6 lg:grid-cols-12'
          }
        >
          {/* Kolom Kiri: Pemindai Kamera & USB Input */}
          <div
            className={
              isFullscreen
                ? 'lg:col-span-7 flex flex-col gap-3 rounded-2xl border border-white/10 bg-slate-900/75 p-4 backdrop-blur-md'
                : 'lg:col-span-7 rounded-xl border bg-card text-card-foreground shadow-sm flex flex-col'
            }
          >
            {/* Header & Switch Mode di dalam kartu (Normal & Mobile Fullscreen) */}
            <div className={isFullscreen ? 'space-y-2.5 sm:hidden' : 'p-5 pb-3 space-y-3'}>
              {!isFullscreen && (
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold tracking-tight flex items-center gap-2">
                      <QrCode className="size-4 text-primary" />
                      Pemindai QR Code Siswa
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Pilih mode absensi, lalu arahkan QR siswa ke kamera atau scanner USB.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-8 text-xs text-muted-foreground"
                    onClick={handleToggleFullscreen}
                    title="Buka tampilan Kiosk layar penuh"
                  >
                    <Maximize2 className="size-4" />
                  </Button>
                </div>
              )}

              <div
                className={`grid grid-cols-2 gap-2 rounded-xl border p-1 ${
                  isFullscreen ? 'border-white/10 bg-white/5' : 'bg-muted/40'
                }`}
              >
                <Button
                  type="button"
                  variant={isCheckIn ? 'default' : 'ghost'}
                  className={`px-2 text-xs sm:px-4 sm:text-sm ${
                    isCheckIn
                      ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-sm'
                      : isFullscreen
                        ? 'text-slate-300 hover:bg-white/10 hover:text-white'
                        : ''
                  }`}
                  onClick={() => setMode('check_in')}
                >
                  <LogIn className="mr-1.5 size-3.5 sm:mr-2 sm:size-4 shrink-0" />
                  <span className="truncate">Masuk (≤ {deadline})</span>
                </Button>
                <Button
                  type="button"
                  variant={!isCheckIn ? 'default' : 'ghost'}
                  className={`px-2 text-xs sm:px-4 sm:text-sm ${
                    !isCheckIn
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-sm'
                      : isFullscreen
                        ? 'text-slate-300 hover:bg-white/10 hover:text-white'
                        : ''
                  }`}
                  onClick={() => setMode('check_out')}
                >
                  <LogOut className="mr-1.5 size-3.5 sm:mr-2 sm:size-4 shrink-0" />
                  <span className="truncate">Mode Pulang</span>
                </Button>
              </div>
            </div>

            {/* Viewport Kamera Persisten */}
            <div className={isFullscreen ? 'flex flex-1 flex-col gap-3 min-h-0' : 'px-5 pb-5 space-y-4 flex-1 flex flex-col'}>
              <div
                className={`relative w-full overflow-hidden rounded-2xl border-2 bg-slate-950 flex items-center justify-center transition-colors duration-200 ${
                  scanFlash === 'success'
                    ? 'border-emerald-400 shadow-[0_0_0_4px_rgba(52,211,153,0.45)]'
                    : scanFlash === 'late'
                      ? 'border-amber-400 shadow-[0_0_0_4px_rgba(251,191,36,0.45)]'
                      : scanFlash === 'warning'
                        ? 'border-sky-400 shadow-[0_0_0_4px_rgba(56,189,248,0.45)]'
                        : scanFlash === 'error'
                          ? 'border-rose-500 shadow-[0_0_0_4px_rgba(244,63,94,0.45)]'
                          : isFullscreen
                            ? 'border-white/15 shadow-2xl'
                            : 'border-border shadow-inner'
                } ${isFullscreen ? 'flex-1 min-h-[260px] sm:min-h-[340px]' : 'aspect-video'}`}
              >
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  className={`h-full w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
                />
                <canvas ref={canvasRef} className="hidden" />

                {/* Overlay Reticle & Laser Scanline saat kamera menyala */}
                {cameraActive && (
                  <>
                    <div className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-slate-950/75 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur border border-white/15">
                      <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
                      LIVE • {isCheckIn ? 'MASUK' : 'PULANG'}
                    </div>

                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div
                        className={`relative overflow-hidden rounded-2xl shadow-[0_0_0_9999px_rgba(2,6,23,0.26)] ${
                          isFullscreen ? 'h-64 w-64 sm:h-80 sm:w-80' : 'h-56 w-56 sm:h-64 sm:w-64'
                        }`}
                      >
                        {/* 4 Sudut Bidik Bercahaya */}
                        <span className={`absolute left-0 top-0 h-8 w-8 rounded-tl-xl border-l-4 border-t-4 ${accentCornerClass}`} />
                        <span className={`absolute right-0 top-0 h-8 w-8 rounded-tr-xl border-r-4 border-t-4 ${accentCornerClass}`} />
                        <span className={`absolute bottom-0 left-0 h-8 w-8 rounded-bl-xl border-b-4 border-l-4 ${accentCornerClass}`} />
                        <span className={`absolute bottom-0 right-0 h-8 w-8 rounded-br-xl border-b-4 border-r-4 ${accentCornerClass}`} />

                        {/* Garis Laser Pemindai */}
                        <div className="absolute inset-x-3 top-3 bottom-3">
                          <div className={`h-0.5 w-full rounded-full animate-qr-scan-line ${accentLaserClass}`} />
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {!cameraActive && (
                  <div className="flex flex-col items-center justify-center gap-3 p-6 text-center text-slate-300">
                    <div className="flex size-16 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
                      <Camera className="size-8 text-slate-400" />
                    </div>
                    <div className="space-y-1 max-w-sm">
                      <p className="text-sm font-semibold text-white">Kamera Pemindai Siap</p>
                      <p className="text-xs text-slate-400">
                        {cameraError ||
                          'Klik tombol di bawah untuk mengaktifkan kamera, atau langsung gunakan scanner QR USB.'}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setCameraActive(true)}
                      className="mt-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      <Camera className="mr-1.5 size-4" />
                      Aktifkan Kamera Scanner
                    </Button>
                  </div>
                )}

                {isScanning && (
                  <div className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-slate-950/85 border border-white/15 px-3 py-1 text-[11px] font-medium text-white shadow backdrop-blur">
                    <Loader2 className="size-3 animate-spin text-emerald-400" />
                    Memverifikasi…
                  </div>
                )}
              </div>

              {/* Kontrol Kamera & Bar USB Scanner */}
              <div className="flex flex-col gap-3">
                {/* Bar Pilih Kamera Terhubung */}
                <div
                  className={`flex flex-col gap-2 rounded-xl border p-2.5 sm:flex-row sm:items-center ${
                    isFullscreen
                      ? 'border-white/10 bg-slate-950/65'
                      : 'border-border bg-muted/25'
                  }`}
                >
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <Camera className={`size-3.5 shrink-0 ${isFullscreen ? 'text-emerald-400' : 'text-primary'}`} />
                    {isFullscreen ? (
                      <select
                        aria-label="Pilih kamera perangkat"
                        value={selectedCameraId}
                        onChange={(e) => setSelectedCameraId(e.target.value)}
                        className="h-8 w-full min-w-0 rounded-md border border-white/15 bg-slate-900 px-2.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-400"
                      >
                        <option value="auto">
                          Otomatis ({facingMode === 'environment' ? 'Kamera Belakang' : 'Kamera Depan'})
                        </option>
                        {cameras.map((cam) => (
                          <option key={cam.deviceId} value={cam.deviceId}>
                            {cam.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Select value={selectedCameraId} onValueChange={setSelectedCameraId}>
                        <SelectTrigger className="h-8 w-full min-w-0 text-xs">
                          <SelectValue placeholder="Pilih kamera perangkat" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="auto">
                            Otomatis ({facingMode === 'environment' ? 'Kamera Belakang' : 'Kamera Depan'})
                          </SelectItem>
                          {cameras.map((cam) => (
                            <SelectItem key={cam.deviceId} value={cam.deviceId}>
                              {cam.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant={isFullscreen ? 'ghost' : 'outline'}
                      className={`h-8 px-2 shrink-0 ${
                        isFullscreen
                          ? 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15 hover:text-white'
                          : ''
                      }`}
                      onClick={() => void refreshCameras()}
                      disabled={isRefreshingCameras}
                      title="Segarkan daftar kamera terhubung"
                    >
                      <RefreshCcw className={`size-3.5 ${isRefreshingCameras ? 'animate-spin' : ''}`} />
                    </Button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {cameraActive ? (
                      <>
                        <Button type="button" size="sm" variant="destructive" className="h-8 text-xs" onClick={stopCamera}>
                          <CameraOff className="mr-1.5 size-3.5" />
                          Matikan
                        </Button>
                        {selectedCameraId === 'auto' && (
                          <Button
                            type="button"
                            size="sm"
                            variant={isFullscreen ? 'ghost' : 'outline'}
                            className={`h-8 text-xs ${
                              isFullscreen
                                ? 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15 hover:text-white'
                                : ''
                            }`}
                            onClick={() =>
                              setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
                            }
                          >
                            <RefreshCcw className="mr-1.5 size-3.5" />
                            {facingMode === 'environment' ? 'Depan' : 'Belakang'}
                          </Button>
                        )}
                      </>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                        onClick={() => setCameraActive(true)}
                      >
                        <Camera className="mr-1.5 size-3.5" />
                        Mulai Scan
                      </Button>
                    )}
                  </div>
                </div>

                <form
                  onSubmit={handleManualSubmit}
                  className={`space-y-1.5 rounded-xl border p-3 ${
                    isFullscreen
                      ? 'border-white/10 bg-slate-950/65'
                      : 'border-border bg-muted/25'
                  }`}
                >
                  <Label
                    htmlFor="qrManualInput"
                    className={`text-xs flex items-center gap-1.5 ${
                      isFullscreen ? 'text-slate-300' : 'text-foreground'
                    }`}
                  >
                    <Keyboard className="size-3.5 text-emerald-500" />
                    Scanner QR USB / Input NIS Manual
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      id="qrManualInput"
                      value={manualInput}
                      onChange={(e) => setManualInput(e.target.value)}
                      placeholder="Scan kartu QR USB atau ketik NIS lalu tekan Enter…"
                      className={`h-9 text-xs font-mono ${
                        isFullscreen
                          ? 'border-white/15 bg-slate-900 text-white placeholder:text-slate-500'
                          : ''
                      }`}
                      autoComplete="off"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      className={`h-9 shrink-0 ${
                        isCheckIn
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'bg-blue-600 hover:bg-blue-700 text-white'
                      }`}
                      disabled={isScanning}
                    >
                      Catat
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          </div>

          {/* Kolom Kanan: Hasil Scan Terakhir + Live Feed (saat Full Screen) */}
          <div
            className={
              isFullscreen
                ? 'lg:col-span-5 flex flex-col gap-3 min-h-0'
                : 'lg:col-span-5 rounded-xl border bg-card text-card-foreground shadow-sm flex flex-col'
            }
          >
            <div
              className={
                isFullscreen
                  ? 'flex flex-1 flex-col gap-3 rounded-2xl border border-white/10 bg-slate-900/75 p-4 backdrop-blur-md min-h-0'
                  : 'p-5 flex-1 flex flex-col gap-4'
              }
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2
                    className={`font-semibold tracking-tight ${
                      isFullscreen ? 'text-base text-white' : 'text-base text-foreground'
                    }`}
                  >
                    Hasil Scan Terakhir
                  </h2>
                  <p className={`text-xs ${isFullscreen ? 'text-slate-400' : 'text-muted-foreground'}`}>
                    Status kehadiran langsung muncul seketika setelah dipindai.
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className={
                    isCheckIn
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-500 text-[11px]'
                      : 'border-sky-500/40 bg-sky-500/15 text-sky-400 text-[11px]'
                  }
                >
                  {isCheckIn ? 'Masuk' : 'Pulang'}
                </Badge>
              </div>

              {renderLastScanContent(isFullscreen)}
            </div>

            {/* Ringkasan Cepat & Feed 5 Aktivitas Terbaru (khusus Full Screen Kiosk) */}
            {isFullscreen && (
              <div className="rounded-2xl border border-white/10 bg-slate-900/75 p-4 backdrop-blur-md space-y-3">
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="rounded-lg border border-white/10 bg-white/5 px-2 py-2">
                    <p className="text-[10px] text-slate-400">Hadir</p>
                    <p className="font-mono text-lg font-bold text-white">{stats.total}</p>
                  </div>
                  <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2 py-2">
                    <p className="text-[10px] text-emerald-300">Tepat</p>
                    <p className="font-mono text-lg font-bold text-emerald-300">{stats.onTime}</p>
                  </div>
                  <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-2 py-2">
                    <p className="text-[10px] text-amber-300">Telat</p>
                    <p className="font-mono text-lg font-bold text-amber-300">{stats.late}</p>
                  </div>
                  <div className="rounded-lg border border-sky-500/25 bg-sky-500/10 px-2 py-2">
                    <p className="text-[10px] text-sky-300">Pulang</p>
                    <p className="font-mono text-lg font-bold text-sky-300">{stats.checkedOut}</p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <History className="size-3.5" />
                    Aktivitas Terbaru Hari Ini
                  </p>
                  {recentFeed.length === 0 ? (
                    <p className="py-3 text-center text-xs text-slate-500">
                      Belum ada siswa yang memindai QR hari ini.
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                      {recentFeed.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-950/60 px-2.5 py-1.5 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Avatar className="size-6 shrink-0">
                              <AvatarImage src={item.avatarUrl ?? undefined} alt={item.studentName} />
                              <AvatarFallback className="bg-slate-800 text-[10px] text-white">
                                {getInitials(item.studentName)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-white">{item.studentName}</p>
                              <p className="truncate text-[10px] text-slate-400">
                                {item.classroomName || '-'}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11px]">
                            {item.checkOutTime ? (
                              <Badge className="bg-blue-600/25 text-sky-300 border border-sky-500/30 text-[10px]">
                                Pulang {item.checkOutTime}
                              </Badge>
                            ) : item.checkInStatus === 'late' ? (
                              <Badge className="bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px]">
                                Telat {item.checkInTime}
                              </Badge>
                            ) : (
                              <Badge className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px]">
                                Masuk {item.checkInTime}
                              </Badge>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Ringkasan Statistik Berikon (Mode Normal) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Card className="border-primary/15">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] text-muted-foreground">Total Tercatat</p>
              <p className="text-2xl font-bold">{stats.total}</p>
            </div>
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Users className="size-4" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-emerald-500/20">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] text-muted-foreground">Tepat Waktu</p>
              <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{stats.onTime}</p>
            </div>
            <div className="flex size-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-4" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-amber-500/20">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] text-muted-foreground">Terlambat</p>
              <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">{stats.late}</p>
            </div>
            <div className="flex size-9 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <ClockAlert className="size-4" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-blue-500/20">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] text-muted-foreground">Sudah Pulang</p>
              <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">{stats.checkedOut}</p>
            </div>
            <div className="flex size-9 items-center justify-center rounded-lg bg-blue-500/15 text-blue-600 dark:text-blue-400">
              <UserCheck className="size-4" />
            </div>
          </CardContent>
        </Card>
        <Card className="col-span-2 sm:col-span-1">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] text-muted-foreground">Belum Pulang</p>
              <p className="text-2xl font-bold text-slate-600 dark:text-slate-300">
                {stats.notCheckedOut}
              </p>
            </div>
            <div className="flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <Clock className="size-4" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Rekap Harian */}
      <Card>
        <CardHeader className="pb-3 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">Rekap Absensi QR Harian</CardTitle>
              <CardDescription className="text-xs">
                Tanggal: <span className="font-mono font-medium text-foreground">{selectedDate}</span>
                {selectedDate === todayDate && ' (Hari Ini)'}
              </CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 text-xs self-start"
              onClick={() => router.refresh()}
            >
              <RefreshCcw className="mr-1.5 size-3.5" />
              Muat Ulang
            </Button>
          </div>

          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama siswa, NIS, atau kelas…"
                className="h-9 pl-8 text-xs"
              />
            </div>
            <DatePicker
              value={selectedDate}
              onChange={handleDateChange}
              clearable={false}
              placeholder="Pilih tanggal"
              className="w-full lg:w-52 [&_button]:h-9 [&_button]:text-xs"
            />
            <div className="grid grid-cols-2 gap-2 lg:contents">
              <Select value={classroomFilter} onValueChange={setClassroomFilter}>
                <SelectTrigger className="h-9 w-full text-xs lg:w-44">
                  <SelectValue placeholder="Semua Kelas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Kelas</SelectItem>
                  {classrooms.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9 w-full text-xs lg:w-44">
                  <SelectValue placeholder="Semua Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Status</SelectItem>
                  <SelectItem value="on_time">Tepat Waktu</SelectItem>
                  <SelectItem value="late">Terlambat</SelectItem>
                  <SelectItem value="checked_out">Sudah Pulang</SelectItem>
                  <SelectItem value="not_checked_out">Belum Pulang</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">No</TableHead>
                  <TableHead>Siswa</TableHead>
                  <TableHead>Kelas</TableHead>
                  <TableHead>Jam Masuk</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Jam Pulang</TableHead>
                  <TableHead>Catatan</TableHead>
                  <TableHead className="text-right w-24">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRecords.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="py-10 text-center text-xs text-muted-foreground"
                    >
                      Belum ada data absensi QR pada tanggal ini.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredRecords.map((row, index) => (
                    <TableRow key={row.id}>
                      <TableCell className="text-xs text-muted-foreground font-mono">
                        {index + 1}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <Avatar className="size-8">
                            <AvatarImage src={row.avatarUrl ?? undefined} alt={row.studentName} />
                            <AvatarFallback className="text-[11px] font-semibold">
                              {getInitials(row.studentName)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="text-xs font-semibold">{row.studentName}</p>
                            <p className="text-[10px] font-mono text-muted-foreground">{row.nis}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[11px]">
                          {row.classroomName || '-'}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold">
                        {row.checkInTime ? `${row.checkInTime} WIB` : '-'}
                      </TableCell>
                      <TableCell>
                        {row.checkInStatus === 'on_time' ? (
                          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[10px]">
                            Tepat Waktu
                          </Badge>
                        ) : row.checkInStatus === 'late' ? (
                          <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 text-[10px]">
                            Terlambat
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px]">
                            Hanya Pulang
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold">
                        {row.checkOutTime ? `${row.checkOutTime} WIB` : '-'}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-[180px] truncate">
                        {row.notes || '-'}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0 text-muted-foreground hover:text-primary"
                            onClick={() => openEditDialog(row)}
                            title="Edit jam datang & pulang"
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                          {canManageSettings && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                              disabled={deletingId === row.id}
                              onClick={() => handleDeleteRecord(row.id)}
                              title="Hapus catatan absensi"
                            >
                              {deletingId === row.id ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="size-3.5" />
                              )}
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Dialog Edit Jam Datang & Jam Pulang (Terpusat HANYA di /dashboard/absensi-qr) */}
      <Dialog open={Boolean(editingRow)} onOpenChange={(open) => !open && setEditingRow(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Jam Datang & Pulang</DialogTitle>
            <DialogDescription className="text-xs">
              {editingRow
                ? `${editingRow.studentName} (${editingRow.nis}) • ${editingRow.classroomName || '-'} • ${editingRow.attendanceDate}`
                : 'Ubah waktu kehadiran siswa.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="editCheckIn" className="text-xs">Jam Datang (WIB)</Label>
                <TimePicker
                  id="editCheckIn"
                  value={editCheckIn}
                  onChange={setEditCheckIn}
                  clearable
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="editCheckOut" className="text-xs">Jam Pulang (WIB)</Label>
                <TimePicker
                  id="editCheckOut"
                  value={editCheckOut}
                  onChange={setEditCheckOut}
                  clearable
                />
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground rounded-md border bg-muted/30 px-2.5 py-2">
              Status <span className="font-semibold text-emerald-600 dark:text-emerald-400">Tepat Waktu</span> /{' '}
              <span className="font-semibold text-amber-600 dark:text-amber-400">Terlambat</span> otomatis dihitung ulang terhadap batas{' '}
              <span className="font-mono font-semibold">{deadline} WIB</span>.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="editNotes" className="text-xs">
                Catatan <span className="text-muted-foreground">(opsional)</span>
              </Label>
              <Input
                id="editNotes"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                maxLength={200}
                placeholder="Mis. Koreksi lupa scan pagi / izin pulang awal…"
                className="h-9 text-xs"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setEditingRow(null)}
            >
              Batal
            </Button>
            <Button type="button" size="sm" onClick={handleSaveEdit} disabled={isSavingEdit}>
              {isSavingEdit && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
              Simpan Perubahan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
