'use client';

import QRCode from 'qrcode';
import {
  getIdCardSizeOption,
  getLanyardSizeOption,
  type IdCardConfig,
} from '@/lib/id-card-config';
import { injectPngDpi } from '@/lib/png-dpi';
import { encodeStudentQrPayload } from '@/lib/student-qr';

export interface IdCardStudentData {
  id: string;
  name: string;
  nis: string;
  nisn?: string | null;
  classroomName?: string | null;
  gender?: string | null;
  birthDate?: string | null;
  avatarUrl?: string | null;
  qrToken: string;
}

export interface IdCardSchoolData {
  schoolName: string;
  npsn?: string | null;
  address?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  logoUrl?: string | null;
}

const imagePromiseCache = new Map<string, Promise<HTMLImageElement | null>>();

function loadCorsImage(url?: string | null): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  const trimmed = url.trim();
  if (!trimmed) return Promise.resolve(null);
  const cached = imagePromiseCache.get(trimmed);
  if (cached) return cached;

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = trimmed;
  });
  imagePromiseCache.set(trimmed, promise);
  return promise;
}

export function clearIdCardImageCache(): void {
  imagePromiseCache.clear();
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [15, 76, 129];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function isDarkHex(hex: string): boolean {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 135;
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const scale = Math.max(w / img.width, h / img.height);
  const drawW = img.width * scale;
  const drawH = img.height * scale;
  const dx = x + (w - drawW) / 2;
  const dy = y + (h - drawH) / 2;
  ctx.drawImage(img, dx, dy, drawW, drawH);
}

function drawContainImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const scale = Math.min(w / img.width, h / img.height);
  const drawW = img.width * scale;
  const drawH = img.height * scale;
  const dx = x + (w - drawW) / 2;
  const dy = y + (h - drawH) / 2;
  ctx.drawImage(img, dx, dy, drawW, drawH);
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        const rest = [current, ...words.slice(i + 1)].join(' ');
        let clipped = rest;
        while (clipped.length > 3 && ctx.measureText(clipped).width > maxWidth) {
          clipped = `${clipped.slice(0, -4).trim()}…`;
        }
        lines.push(clipped);
        return lines;
      }
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

function drawInitialsAvatar(
  ctx: CanvasRenderingContext2D,
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  primary: string,
  accent: string
): void {
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, primary);
  grad.addColorStop(1, accent);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${Math.round(Math.min(w, h) * 0.34)}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(initials || 'S', x + w / 2, y + h / 2 + 2);
}

function drawSchoolBadge(
  ctx: CanvasRenderingContext2D,
  logo: HTMLImageElement | null,
  schoolName: string,
  cx: number,
  cy: number,
  size: number,
  primary: string,
  bgFill = '#ffffff'
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
  ctx.fillStyle = bgFill;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = rgba(primary, 0.2);
  ctx.stroke();

  if (logo) {
    ctx.beginPath();
    ctx.arc(cx, cy, size / 2 - 4, 0, Math.PI * 2);
    ctx.clip();
    drawContainImage(ctx, logo, cx - size / 2 + 7, cy - size / 2 + 7, size - 14, size - 14);
  } else {
    const abbr = schoolName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('');
    ctx.fillStyle = primary;
    ctx.font = `800 ${Math.round(size * 0.34)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(abbr || 'SF', cx, cy + 1);
  }
  ctx.restore();
}

function drawIslamicPattern(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  color: string,
  alpha: number
): void {
  ctx.save();
  ctx.strokeStyle = rgba(color, alpha);
  ctx.lineWidth = 1.6;
  const step = 64;
  for (let y = -step; y < height + step; y += step) {
    for (let x = -step; x < width + step; x += step) {
      const r = 18;
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeRect(-r / Math.SQRT2, -r / Math.SQRT2, (r * 2) / Math.SQRT2, (r * 2) / Math.SQRT2);
      ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-r / Math.SQRT2, -r / Math.SQRT2, (r * 2) / Math.SQRT2, (r * 2) / Math.SQRT2);
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawTemplateBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  config: IdCardConfig,
  side: 'front' | 'back'
): void {
  const { template, primaryColor, accentColor, cardColor } = config;
  const isLandscape = width > height;
  const unit = Math.min(width, height);

  // Base card fill
  ctx.fillStyle = cardColor;
  ctx.fillRect(0, 0, width, height);

  if (template === 'modern_wave') {
    const headerH =
      height * (side === 'front' ? (isLandscape ? 0.3 : 0.255) : isLandscape ? 0.25 : 0.2);
    const waveAmp = height * 0.036;
    const grad = ctx.createLinearGradient(0, 0, width, headerH);
    grad.addColorStop(0, primaryColor);
    grad.addColorStop(1, accentColor);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(width, 0);
    ctx.lineTo(width, headerH - waveAmp);
    ctx.bezierCurveTo(
      width * 0.72,
      headerH + waveAmp * 0.95,
      width * 0.28,
      headerH - waveAmp * 1.6,
      0,
      headerH - waveAmp * 0.1
    );
    ctx.closePath();
    ctx.fill();

    // Accent lower wave
    ctx.fillStyle = rgba(accentColor, 0.14);
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(width, height);
    ctx.lineTo(width, height - height * 0.078);
    ctx.bezierCurveTo(
      width * 0.65,
      height - height * 0.115,
      width * 0.35,
      height - height * 0.02,
      0,
      height - height * 0.064
    );
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = primaryColor;
    const barH = Math.max(10, Math.round(height * 0.017));
    ctx.fillRect(0, height - barH, width, barH);
  } else if (template === 'islamic_geometric') {
    drawIslamicPattern(ctx, width, height, primaryColor, 0.08);
    const bandH = height * (isLandscape ? 0.27 : 0.225);
    const grad = ctx.createLinearGradient(0, 0, width, bandH);
    grad.addColorStop(0, primaryColor);
    grad.addColorStop(1, rgba(primaryColor, 0.92));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, bandH);
    drawIslamicPattern(ctx, width, bandH, '#ffffff', 0.12);

    const accentBar = Math.max(6, Math.round(height * 0.009));
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, bandH, width, accentBar);

    const footH = Math.max(18, Math.round(height * 0.03));
    ctx.fillStyle = primaryColor;
    ctx.fillRect(0, height - footH, width, footH);
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, height - footH - accentBar, width, accentBar);
  } else if (template === 'classic_formal') {
    const outerPad = Math.max(14, Math.round(unit * 0.028));
    const innerPad = outerPad + Math.max(8, Math.round(unit * 0.015));
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = Math.max(5, Math.round(unit * 0.012));
    ctx.strokeRect(outerPad, outerPad, width - outerPad * 2, height - outerPad * 2);
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = Math.max(2, Math.round(unit * 0.004));
    ctx.strokeRect(innerPad, innerPad, width - innerPad * 2, height - innerPad * 2);

    const headerH = height * (isLandscape ? 0.245 : 0.21);
    ctx.fillStyle = primaryColor;
    ctx.fillRect(outerPad, outerPad, width - outerPad * 2, headerH);
    ctx.fillStyle = accentColor;
    ctx.fillRect(outerPad, outerPad + headerH, width - outerPad * 2, Math.max(5, Math.round(height * 0.007)));

    const footH = Math.max(14, Math.round(height * 0.02));
    ctx.fillStyle = primaryColor;
    ctx.fillRect(outerPad, height - outerPad - footH, width - outerPad * 2, footH);
  } else if (template === 'minimal_clean') {
    const stripeW = Math.max(14, Math.round(unit * 0.028));
    const accentW = Math.max(5, Math.round(unit * 0.01));
    ctx.fillStyle = primaryColor;
    ctx.fillRect(0, 0, stripeW, height);
    ctx.fillStyle = accentColor;
    ctx.fillRect(stripeW, 0, accentW, height);

    ctx.fillStyle = rgba(primaryColor, 0.05);
    ctx.beginPath();
    ctx.arc(width - unit * 0.06, height - unit * 0.06, unit * 0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = rgba(accentColor, 0.25);
    ctx.fillRect(0, height - Math.max(8, Math.round(height * 0.011)), width, Math.max(8, Math.round(height * 0.011)));
  } else {
    // vibrant_badge
    const rightY = height * (isLandscape ? 0.22 : 0.185);
    const leftY = height * (isLandscape ? 0.33 : 0.27);
    const band = Math.max(10, Math.round(height * 0.016));
    ctx.fillStyle = primaryColor;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(width, 0);
    ctx.lineTo(width, rightY);
    ctx.lineTo(0, leftY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.moveTo(0, leftY - band * 0.6);
    ctx.lineTo(width, rightY - band * 0.6);
    ctx.lineTo(width, rightY + band * 0.4);
    ctx.lineTo(0, leftY + band * 0.4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = rgba(primaryColor, 0.09);
    ctx.beginPath();
    ctx.arc(width - unit * 0.03, height - unit * 0.03, unit * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accentColor;
    const footH = Math.max(10, Math.round(height * 0.015));
    ctx.fillRect(0, height - footH, width, footH);
  }
}

async function generateQrCanvas(payload: string, size: number): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  await QRCode.toCanvas(canvas, payload, {
    width: size,
    // Standar ISO 4-modul quiet zone agar 3 kotak sudut QR langsung terkunci kamera USB/HP
    margin: 4,
    errorCorrectionLevel: 'M',
    color: {
      // Hitam pekat murni di atas putih murni untuk kontras maksimal di kamera buram/redup
      dark: '#000000',
      light: '#ffffff',
    },
  });
  return canvas;
}

function drawSharpQr(
  ctx: CanvasRenderingContext2D,
  qrCanvas: HTMLCanvasElement,
  x: number,
  y: number,
  size: number
): void {
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qrCanvas, x, y, size, size);
  ctx.imageSmoothingEnabled = prevSmooth;
}

/**
 * Merender gambar QR Code saja untuk satu siswa — desain minimalis, kontras tinggi,
 * tanpa bingkai dekat yang mengganggu zona putih tepi (quiet zone) sehingga sangat cepat dipindai.
 */
export async function renderStudentQrCanvas(
  student: IdCardStudentData,
  school: IdCardSchoolData,
  options: { size?: number; includeLabel?: boolean } = {}
): Promise<HTMLCanvasElement> {
  const qrSize = options.size ?? 720;
  const includeLabel = options.includeLabel ?? true;
  const pad = 44;
  const headerH = includeLabel ? 64 : 0;
  const footerH = includeLabel ? 124 : 0;

  const canvas = document.createElement('canvas');
  canvas.width = qrSize + pad * 2;
  canvas.height = qrSize + pad * 2 + headerH + footerH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (includeLabel) {
    ctx.fillStyle = '#475569';
    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(school.schoolName.toUpperCase(), canvas.width / 2, 42);
  }

  const qrCanvas = await generateQrCanvas(encodeStudentQrPayload(student.qrToken), qrSize);
  const qrY = headerH + pad;
  drawSharpQr(ctx, qrCanvas, pad, qrY, qrSize);

  if (includeLabel) {
    const labelStartY = qrY + qrSize + 28;
    ctx.fillStyle = '#000000';
    ctx.font = '800 32px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    const nameLines = wrapText(ctx, student.name, canvas.width - 72, 1);
    ctx.fillText(nameLines[0] ?? student.name, canvas.width / 2, labelStartY);

    ctx.fillStyle = '#334155';
    ctx.font = '600 22px system-ui, -apple-system, sans-serif';
    const meta = `NIS: ${student.nis}${student.classroomName ? `  •  ${student.classroomName}` : ''}`;
    ctx.fillText(meta, canvas.width / 2, labelStartY + 42);
  }

  return canvas;
}

/**
 * Merender sisi DEPAN ID Card siswa (unik per siswa).
 * Jika `config.showQrCode === false`, kartu tidak memuat QR sama sekali dan menampilkan logo sekolah.
 */
export async function renderStudentIdCardFront(
  student: IdCardStudentData,
  school: IdCardSchoolData,
  config: IdCardConfig,
  activeAcademicYear = ''
): Promise<HTMLCanvasElement> {
  const cardSpec = getIdCardSizeOption(config.cardSize, config.orientation);
  const width = cardSpec.exportWidthPx;
  const height = cardSpec.exportHeightPx;
  const isLandscape = cardSpec.orientation === 'landscape';

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const qrRenderSize = Math.round(
    isLandscape ? Math.min(height * 0.34, width * 0.22) : Math.min(width * 0.36, height * 0.21)
  );

  const [logo, avatar, qrCanvas] = await Promise.all([
    loadCorsImage(school.logoUrl),
    loadCorsImage(student.avatarUrl),
    config.showQrCode
      ? generateQrCanvas(encodeStudentQrPayload(student.qrToken), Math.max(200, qrRenderSize))
      : Promise.resolve(null),
  ]);

  drawTemplateBackground(ctx, width, height, config, 'front');

  const isMinimal = config.template === 'minimal_clean';
  const headerTextColor = isMinimal
    ? isDarkHex(config.cardColor)
      ? '#f8fafc'
      : config.textColor
    : '#ffffff';
  const headerSubColor = isMinimal
    ? isDarkHex(config.cardColor)
      ? 'rgba(248,250,252,0.72)'
      : 'rgba(15,23,42,0.65)'
    : 'rgba(255,255,255,0.86)';
  const bodySubColor = isDarkHex(config.cardColor) ? 'rgba(248,250,252,0.7)' : '#475569';
  const dividerColor = isDarkHex(config.cardColor) ? 'rgba(255,255,255,0.14)' : rgba(config.primaryColor, 0.14);
  const yearLabel = config.academicYearLabel || activeAcademicYear;

  if (!isLandscape) {
    // ===== PORTRAIT PROPORSIONAL (B1: 650×1004, B2: 827×1240, B3: 1004×1240, B4: 1122×1594) =====
    const s = Math.min(width / 650, height / 1004);
    const cx = width / 2;
    const slotTop = Math.round(height * 0.074);
    const logoSize = Math.round(80 * s);
    drawSchoolBadge(ctx, logo, school.schoolName, cx, slotTop + logoSize * 0.5, logoSize, config.primaryColor);

    ctx.fillStyle = headerTextColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${Math.round(27 * s)}px system-ui, -apple-system, sans-serif`;
    const schoolLines = wrapText(ctx, school.schoolName.toUpperCase(), width - Math.round(92 * s), 1);
    ctx.fillText(schoolLines[0] ?? school.schoolName, cx, slotTop + logoSize + Math.round(20 * s));

    ctx.fillStyle = headerSubColor;
    ctx.font = `600 ${Math.round(16 * s)}px system-ui, -apple-system, sans-serif`;
    const subText = school.npsn ? `NPSN: ${school.npsn}  •  ${config.cardTitle}` : config.cardTitle;
    ctx.fillText(subText, cx, slotTop + logoSize + Math.round(48 * s));

    // Student photo
    const photoSize = Math.round(
      Math.min(width * (config.showQrCode ? 0.34 : 0.42), height * (config.showQrCode ? 0.205 : 0.245))
    );
    const photoY = Math.round(height * (config.showQrCode ? 0.268 : 0.285));
    const framePad = Math.round(8 * s);
    const frameRadius = Math.round(28 * s);

    ctx.save();
    roundedRect(
      ctx,
      cx - photoSize / 2 - framePad,
      photoY - framePad,
      photoSize + framePad * 2,
      photoSize + framePad * 2,
      frameRadius
    );
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
    ctx.shadowBlur = Math.round(18 * s);
    ctx.shadowOffsetY = Math.round(7 * s);
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundedRect(ctx, cx - photoSize / 2, photoY, photoSize, photoSize, Math.round(22 * s));
    ctx.clip();
    if (avatar) {
      drawCoverImage(ctx, avatar, cx - photoSize / 2, photoY, photoSize, photoSize);
    } else {
      drawInitialsAvatar(
        ctx,
        student.name,
        cx - photoSize / 2,
        photoY,
        photoSize,
        photoSize,
        config.primaryColor,
        config.accentColor
      );
    }
    ctx.restore();

    roundedRect(ctx, cx - photoSize / 2, photoY, photoSize, photoSize, Math.round(22 * s));
    ctx.lineWidth = Math.max(3, Math.round(4 * s));
    ctx.strokeStyle = config.accentColor;
    ctx.stroke();

    // Name & role pill
    const nameFont = Math.round(31 * s);
    const nameLineH = Math.round(38 * s);
    const nameY = photoY + photoSize + Math.round(42 * s);
    ctx.fillStyle = config.textColor;
    ctx.font = `800 ${nameFont}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    const nameLines = wrapText(ctx, student.name, width - Math.round(88 * s), 2);
    nameLines.forEach((line, idx) => {
      ctx.fillText(line, cx, nameY + idx * nameLineH);
    });

    const metaTop = nameY + nameLines.length * nameLineH + Math.round(6 * s);
    const pillW = Math.min(width - Math.round(120 * s), Math.round(250 * s));
    const pillH = Math.round(38 * s);
    roundedRect(ctx, cx - pillW / 2, metaTop, pillW, pillH, 999);
    ctx.fillStyle = rgba(config.accentColor, 0.16);
    ctx.fill();
    ctx.fillStyle = isDarkHex(config.cardColor) ? '#f8fafc' : config.primaryColor;
    ctx.font = `700 ${Math.round(18 * s)}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(student.classroomName || 'Siswa Aktif', cx, metaTop + pillH / 2 + 1);

    // Info grid
    const infoY = metaTop + pillH + Math.round(24 * s);
    const ruleInset = Math.round(width * 0.12);
    ctx.strokeStyle = dividerColor;
    ctx.lineWidth = Math.max(1.5, 1.5 * s);
    ctx.beginPath();
    ctx.moveTo(ruleInset, infoY - Math.round(10 * s));
    ctx.lineTo(width - ruleInset, infoY - Math.round(10 * s));
    ctx.stroke();

    ctx.textAlign = 'center';
    const cols = student.nisn
      ? [
          { label: 'NIS', value: student.nis },
          { label: 'NISN', value: student.nisn },
        ]
      : [
          { label: 'NIS', value: student.nis },
          { label: 'TAHUN AJARAN', value: yearLabel || 'Aktif' },
        ];
    const colOffset = Math.round(width * 0.21);
    cols.forEach((col, i) => {
      const colX = cx + (i === 0 ? -colOffset : colOffset);
      ctx.fillStyle = bodySubColor;
      ctx.font = `600 ${Math.round(14 * s)}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(col.label, colX, infoY + Math.round(10 * s));
      ctx.fillStyle = config.textColor;
      ctx.font = `700 ${Math.round(21 * s)}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(col.value, colX, infoY + Math.round(36 * s));
    });

    // Bottom section: QR Code OR School Logo Emblem (no QR)
    if (config.showQrCode && qrCanvas) {
      const qrBoxSize = qrRenderSize;
      const qrPad = Math.round(12 * s);
      const qrBoxY = height - qrBoxSize - Math.round(84 * s);
      ctx.save();
      roundedRect(ctx, cx - qrBoxSize / 2 - qrPad, qrBoxY - qrPad, qrBoxSize + qrPad * 2, qrBoxSize + qrPad * 2, Math.round(20 * s));
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(15, 23, 42, 0.1)';
      ctx.shadowBlur = Math.round(12 * s);
      ctx.fill();
      ctx.strokeStyle = rgba(config.primaryColor, 0.22);
      ctx.lineWidth = Math.max(2, Math.round(2 * s));
      ctx.stroke();
      ctx.restore();

      drawSharpQr(ctx, qrCanvas, cx - qrBoxSize / 2, qrBoxY, qrBoxSize);

      ctx.fillStyle = bodySubColor;
      ctx.font = `700 ${Math.round(13 * s)}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('PINDAI UNTUK ABSENSI HARIAN', cx, qrBoxY + qrBoxSize + Math.round(30 * s));
    } else {
      const boxMarginX = Math.round(width * 0.11);
      const boxW = width - boxMarginX * 2;
      const boxH = Math.round(128 * s);
      const boxY = height - boxH - Math.round(68 * s);
      const emblemSize = Math.round(86 * s);

      roundedRect(ctx, boxMarginX, boxY, boxW, boxH, Math.round(22 * s));
      ctx.fillStyle = rgba(config.primaryColor, isDarkHex(config.cardColor) ? 0.28 : 0.06);
      ctx.fill();
      ctx.strokeStyle = rgba(config.accentColor, 0.35);
      ctx.lineWidth = Math.max(2, Math.round(2 * s));
      ctx.stroke();

      const badgeX = boxMarginX + Math.round(22 * s) + emblemSize / 2;
      const textStartX = boxMarginX + Math.round(38 * s) + emblemSize;
      drawSchoolBadge(ctx, logo, school.schoolName, badgeX, boxY + boxH / 2, emblemSize, config.primaryColor);
      ctx.textAlign = 'left';
      ctx.fillStyle = config.textColor;
      ctx.font = `800 ${Math.round(20 * s)}px system-ui, -apple-system, sans-serif`;
      const maxLabelW = Math.max(120, boxMarginX + boxW - textStartX - Math.round(18 * s));
      const labelLines = wrapText(ctx, school.schoolName, maxLabelW, 2);
      labelLines.forEach((line, idx) => {
        ctx.fillText(
          line,
          textStartX,
          boxY + boxH / 2 - (labelLines.length > 1 ? Math.round(18 * s) : Math.round(8 * s)) + idx * Math.round(24 * s)
        );
      });
      ctx.fillStyle = bodySubColor;
      ctx.font = `600 ${Math.round(15 * s)}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(
        yearLabel ? `TA ${yearLabel} • Resmi Sekolah` : 'Identitas Resmi Siswa',
        textStartX,
        boxY + boxH / 2 + Math.round(28 * s)
      );
    }
  } else {
    // ===== LANDSCAPE PROPORSIONAL (A1: 1004×626, A2: 1075×791, A3: 1181×945) =====
    const s = Math.min(width / 1004, height / 626);
    const leftX = Math.round(width * (isMinimal ? 0.056 : 0.048));
    const headerTop = Math.round(height * 0.11);
    const logoSize = Math.round(74 * s);

    drawSchoolBadge(ctx, logo, school.schoolName, leftX + logoSize / 2, headerTop + logoSize * 0.42, logoSize, config.primaryColor);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = headerTextColor;
    ctx.font = `800 ${Math.round(29 * s)}px system-ui, -apple-system, sans-serif`;
    const schoolLines = wrapText(ctx, school.schoolName.toUpperCase(), width - leftX - logoSize - Math.round(220 * s), 1);
    ctx.fillText(schoolLines[0] ?? school.schoolName, leftX + logoSize + Math.round(20 * s), headerTop + Math.round(16 * s));
    ctx.fillStyle = headerSubColor;
    ctx.font = `600 ${Math.round(16 * s)}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(
      school.npsn ? `NPSN: ${school.npsn}  •  ${config.cardTitle}` : config.cardTitle,
      leftX + logoSize + Math.round(20 * s),
      headerTop + Math.round(46 * s)
    );

    if (yearLabel) {
      const pillW = Math.round(170 * s);
      const pillH = Math.round(36 * s);
      const pillX = width - leftX - pillW;
      roundedRect(ctx, pillX, headerTop + Math.round(10 * s), pillW, pillH, 999);
      ctx.fillStyle = isMinimal ? rgba(config.primaryColor, 0.12) : 'rgba(255,255,255,0.22)';
      ctx.fill();
      ctx.fillStyle = headerTextColor;
      ctx.textAlign = 'center';
      ctx.font = `700 ${Math.round(15 * s)}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(`TA ${yearLabel}`, pillX + pillW / 2, headerTop + Math.round(10 * s) + pillH / 2);
    }

    // Student photo on left (rasio potret 4:5 agar tidak melar)
    const bodyTop = Math.round(height * 0.365);
    const bodyCenterY = Math.round(height * 0.62);
    const photoH = Math.round(Math.min(height * 0.44, width * 0.255));
    const photoW = Math.round(photoH * 0.8);
    const photoX = leftX + Math.round(6 * s);
    const photoY = Math.max(bodyTop, bodyCenterY - Math.round(photoH / 2));
    const framePad = Math.round(7 * s);

    ctx.save();
    roundedRect(ctx, photoX - framePad, photoY - framePad, photoW + framePad * 2, photoH + framePad * 2, Math.round(22 * s));
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
    ctx.shadowBlur = Math.round(14 * s);
    ctx.shadowOffsetY = Math.round(6 * s);
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundedRect(ctx, photoX, photoY, photoW, photoH, Math.round(18 * s));
    ctx.clip();
    if (avatar) {
      drawCoverImage(ctx, avatar, photoX, photoY, photoW, photoH);
    } else {
      drawInitialsAvatar(
        ctx,
        student.name,
        photoX,
        photoY,
        photoW,
        photoH,
        config.primaryColor,
        config.accentColor
      );
    }
    ctx.restore();
    roundedRect(ctx, photoX, photoY, photoW, photoH, Math.round(18 * s));
    ctx.lineWidth = Math.max(3, Math.round(4 * s));
    ctx.strokeStyle = config.accentColor;
    ctx.stroke();

    // Right panel reservation
    const qrBox = qrRenderSize;
    const rightPanelStart = config.showQrCode
      ? width - leftX - qrBox - Math.round(20 * s)
      : width - leftX - Math.round(170 * s);

    // Student text block in middle
    const textX = photoX + photoW + Math.round(32 * s);
    const textMaxW = Math.max(200, rightPanelStart - textX - Math.round(16 * s));
    ctx.textAlign = 'left';
    ctx.fillStyle = config.textColor;
    ctx.font = `800 ${Math.round(32 * s)}px system-ui, -apple-system, sans-serif`;
    const nameLines = wrapText(ctx, student.name, textMaxW, 2);
    const nameStartY = photoY + Math.round(26 * s);
    nameLines.forEach((line, idx) => {
      ctx.fillText(line, textX, nameStartY + idx * Math.round(38 * s));
    });

    const badgeY = nameStartY + nameLines.length * Math.round(38 * s) + Math.round(4 * s);
    const badgeW = Math.min(textMaxW, Math.round(210 * s));
    const badgeH = Math.round(36 * s);
    roundedRect(ctx, textX, badgeY, badgeW, badgeH, 999);
    ctx.fillStyle = rgba(config.accentColor, 0.16);
    ctx.fill();
    ctx.fillStyle = isDarkHex(config.cardColor) ? '#f8fafc' : config.primaryColor;
    ctx.font = `700 ${Math.round(17 * s)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(student.classroomName || 'Siswa Aktif', textX + badgeW / 2, badgeY + badgeH / 2 + 1);

    const rowY = badgeY + badgeH + Math.round(32 * s);
    ctx.textAlign = 'left';
    const fields = [
      { label: 'NIS', value: student.nis },
      { label: 'NISN', value: student.nisn || '-' },
      ...(student.gender ? [{ label: 'KELAMIN', value: student.gender === 'L' ? 'Laki-laki' : 'Perempuan' }] : []),
    ];
    fields.forEach((f, idx) => {
      const y = rowY + idx * Math.round(36 * s);
      ctx.fillStyle = bodySubColor;
      ctx.font = `700 ${Math.round(14 * s)}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(f.label, textX, y);
      ctx.fillStyle = config.textColor;
      ctx.font = `700 ${Math.round(20 * s)}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(f.value, textX + Math.round(108 * s), y);
    });

    // Right panel: QR Code OR School Logo Emblem (no QR)
    if (config.showQrCode && qrCanvas) {
      const qrPad = Math.round(11 * s);
      const qrX = width - leftX - qrBox - qrPad * 0.6;
      const qrY = Math.max(bodyTop, bodyCenterY - Math.round(qrBox / 2) - Math.round(10 * s));
      ctx.save();
      roundedRect(ctx, qrX - qrPad, qrY - qrPad, qrBox + qrPad * 2, qrBox + qrPad * 2, Math.round(18 * s));
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(15, 23, 42, 0.12)';
      ctx.shadowBlur = Math.round(14 * s);
      ctx.fill();
      ctx.strokeStyle = rgba(config.primaryColor, 0.24);
      ctx.lineWidth = Math.max(2, Math.round(2 * s));
      ctx.stroke();
      ctx.restore();

      drawSharpQr(ctx, qrCanvas, qrX, qrY, qrBox);
      ctx.fillStyle = bodySubColor;
      ctx.font = `700 ${Math.round(13 * s)}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('QR ABSENSI', qrX + qrBox / 2, qrY + qrBox + Math.round(28 * s));
    } else {
      const emblemSize = Math.round(Math.min(height * 0.27, 165 * s));
      const emblemX = width - leftX - emblemSize / 2 - Math.round(14 * s);
      const emblemY = bodyCenterY - Math.round(10 * s);
      drawSchoolBadge(ctx, logo, school.schoolName, emblemX, emblemY, emblemSize, config.primaryColor);
      ctx.fillStyle = bodySubColor;
      ctx.font = `700 ${Math.round(13 * s)}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('KARTU RESMI SISWA', emblemX, emblemY + emblemSize / 2 + Math.round(24 * s));
    }
  }

  return canvas;
}

/**
 * Merender sisi BELAKANG ID Card siswa (100% seragam untuk seluruh siswa).
 * Dimensi mengikuti `config.cardSize` (`B1`–`B4`, `A1`–`A3`) pada 300 DPI.
 */
export async function renderStudentIdCardBack(
  school: IdCardSchoolData,
  config: IdCardConfig
): Promise<HTMLCanvasElement> {
  const cardSpec = getIdCardSizeOption(config.cardSize, config.orientation);
  const width = cardSpec.exportWidthPx;
  const height = cardSpec.exportHeightPx;
  const isLandscape = cardSpec.orientation === 'landscape';

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const logo = await loadCorsImage(school.logoUrl);
  drawTemplateBackground(ctx, width, height, config, 'back');

  const isMinimal = config.template === 'minimal_clean';
  const headerTextColor = isMinimal
    ? isDarkHex(config.cardColor)
      ? '#f8fafc'
      : config.textColor
    : '#ffffff';
  const bodySubColor = isDarkHex(config.cardColor) ? 'rgba(248,250,252,0.75)' : '#475569';
  const panelFill = isDarkHex(config.cardColor) ? 'rgba(255,255,255,0.06)' : rgba(config.primaryColor, 0.045);
  const cx = width / 2;

  if (!isLandscape) {
    // ===== PORTRAIT BACK PROPORSIONAL =====
    const s = Math.min(width / 650, height / 1004);
    const slotTop = Math.round(height * 0.072);
    const logoSize = Math.round(70 * s);
    drawSchoolBadge(ctx, logo, school.schoolName, cx, slotTop + logoSize * 0.44, logoSize, config.primaryColor);
    ctx.fillStyle = headerTextColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${Math.round(23 * s)}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(school.schoolName.toUpperCase(), cx, slotTop + logoSize + Math.round(14 * s));

    // Rules panel
    const panelX = Math.round(width * 0.085);
    const panelY = Math.round(height * 0.232);
    const panelW = width - panelX * 2;
    const panelH = Math.round(height * 0.425);
    roundedRect(ctx, panelX, panelY, panelW, panelH, Math.round(22 * s));
    ctx.fillStyle = panelFill;
    ctx.fill();
    ctx.strokeStyle = rgba(config.primaryColor, 0.16);
    ctx.lineWidth = Math.max(2, Math.round(2 * s));
    ctx.stroke();

    ctx.fillStyle = config.textColor;
    ctx.font = `800 ${Math.round(18 * s)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    const titleLines = wrapText(ctx, config.backTitle, panelW - Math.round(40 * s), 2);
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, cx, panelY + Math.round(38 * s) + idx * Math.round(24 * s));
    });

    ctx.fillStyle = config.accentColor;
    const barW = Math.round(92 * s);
    ctx.fillRect(cx - barW / 2, panelY + Math.round(38 * s) + titleLines.length * Math.round(24 * s), barW, Math.max(3, Math.round(4 * s)));

    let y = panelY + Math.round(80 * s) + (titleLines.length > 1 ? Math.round(16 * s) : 0);
    ctx.textAlign = 'left';
    config.backRules.slice(0, 6).forEach((rule, idx) => {
      ctx.fillStyle = config.primaryColor;
      ctx.font = `800 ${Math.round(17 * s)}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(`${idx + 1}.`, panelX + Math.round(24 * s), y);

      ctx.fillStyle = config.textColor;
      ctx.font = `500 ${Math.round(16 * s)}px system-ui, -apple-system, sans-serif`;
      const lines = wrapText(ctx, rule, panelW - Math.round(72 * s), 3);
      lines.forEach((line, li) => {
        ctx.fillText(line, panelX + Math.round(52 * s), y + li * Math.round(22 * s));
      });
      y += Math.max(lines.length, 1) * Math.round(22 * s) + Math.round(14 * s);
    });

    // School contact section
    const contactY = Math.round(height * 0.695);
    ctx.textAlign = 'center';
    ctx.fillStyle = config.primaryColor;
    ctx.font = `800 ${Math.round(17 * s)}px system-ui, -apple-system, sans-serif`;
    ctx.fillText('INFORMASI & KONTAK SEKOLAH', cx, contactY);

    let cy = contactY + Math.round(32 * s);
    ctx.fillStyle = bodySubColor;
    ctx.font = `500 ${Math.round(15 * s)}px system-ui, -apple-system, sans-serif`;
    if (school.address) {
      const addrLines = wrapText(ctx, school.address, width - Math.round(104 * s), 3);
      addrLines.forEach((line) => {
        ctx.fillText(line, cx, cy);
        cy += Math.round(21 * s);
      });
    }
    const contactBits = [
      school.phone ? `Telp: ${school.phone}` : '',
      school.whatsapp ? `WA: ${school.whatsapp}` : '',
    ].filter(Boolean);
    if (contactBits.length > 0) {
      cy += Math.round(6 * s);
      ctx.fillStyle = config.textColor;
      ctx.font = `600 ${Math.round(15 * s)}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(contactBits.join('  •  '), cx, cy);
      cy += Math.round(23 * s);
    }
    if (school.email) {
      ctx.fillStyle = bodySubColor;
      ctx.font = `500 ${Math.round(15 * s)}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(school.email, cx, cy);
    }

    if (config.backFooterNote) {
      const footY = height - Math.round(98 * s);
      ctx.fillStyle = bodySubColor;
      ctx.font = `italic 500 ${Math.round(14 * s)}px system-ui, -apple-system, sans-serif`;
      const footLines = wrapText(ctx, config.backFooterNote, width - Math.round(104 * s), 2);
      footLines.forEach((line, idx) => {
        ctx.fillText(line, cx, footY + idx * Math.round(19 * s));
      });
    }
  } else {
    // ===== LANDSCAPE BACK PROPORSIONAL =====
    const s = Math.min(width / 1004, height / 626);
    const leftX = Math.round(width * (isMinimal ? 0.056 : 0.05));
    const headerTop = Math.round(height * 0.105);
    const logoSize = Math.round(66 * s);
    drawSchoolBadge(ctx, logo, school.schoolName, leftX + logoSize / 2, headerTop + logoSize * 0.38, logoSize, config.primaryColor);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = headerTextColor;
    ctx.font = `800 ${Math.round(27 * s)}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(school.schoolName.toUpperCase(), leftX + logoSize + Math.round(20 * s), headerTop + Math.round(14 * s));
    ctx.fillStyle = isMinimal ? bodySubColor : 'rgba(255,255,255,0.88)';
    ctx.font = `600 ${Math.round(15 * s)}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(school.npsn ? `NPSN: ${school.npsn}` : 'Identitas Resmi Sekolah', leftX + logoSize + Math.round(20 * s), headerTop + Math.round(42 * s));

    // Two-column body: Rules (left) & Contact/Logo (right)
    const rulesX = leftX;
    const rulesY = Math.round(height * 0.34);
    const rulesW = Math.round(width * 0.56);
    const rulesH = Math.round(height * 0.5);
    roundedRect(ctx, rulesX, rulesY, rulesW, rulesH, Math.round(20 * s));
    ctx.fillStyle = panelFill;
    ctx.fill();
    ctx.strokeStyle = rgba(config.primaryColor, 0.16);
    ctx.lineWidth = Math.max(2, Math.round(2 * s));
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = config.textColor;
    ctx.font = `800 ${Math.round(17 * s)}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(config.backTitle, rulesX + Math.round(24 * s), rulesY + Math.round(32 * s));
    ctx.fillStyle = config.accentColor;
    ctx.fillRect(rulesX + Math.round(24 * s), rulesY + Math.round(48 * s), Math.round(82 * s), Math.max(3, Math.round(4 * s)));

    let y = rulesY + Math.round(76 * s);
    config.backRules.slice(0, 5).forEach((rule, idx) => {
      ctx.fillStyle = config.primaryColor;
      ctx.font = `800 ${Math.round(15 * s)}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(`${idx + 1}.`, rulesX + Math.round(24 * s), y);
      ctx.fillStyle = config.textColor;
      ctx.font = `500 ${Math.round(15 * s)}px system-ui, -apple-system, sans-serif`;
      const lines = wrapText(ctx, rule, rulesW - Math.round(70 * s), 2);
      lines.forEach((line, li) => {
        ctx.fillText(line, rulesX + Math.round(50 * s), y + li * Math.round(20 * s));
      });
      y += Math.max(lines.length, 1) * Math.round(20 * s) + Math.round(12 * s);
    });

    const rightX = rulesX + rulesW + Math.round(28 * s);
    const rightW = width - rightX - leftX;
    const rightCx = rightX + rightW / 2;
    const rightLogoSize = Math.round(Math.min(110 * s, rightW * 0.48));
    drawSchoolBadge(ctx, logo, school.schoolName, rightCx, rulesY + Math.round(58 * s), rightLogoSize, config.primaryColor);

    ctx.textAlign = 'center';
    let cy = rulesY + Math.round(58 * s) + rightLogoSize / 2 + Math.round(28 * s);
    ctx.fillStyle = config.primaryColor;
    ctx.font = `800 ${Math.round(15 * s)}px system-ui, -apple-system, sans-serif`;
    ctx.fillText('KONTAK SEKOLAH', rightCx, cy);
    cy += Math.round(25 * s);

    ctx.fillStyle = bodySubColor;
    ctx.font = `500 ${Math.round(14 * s)}px system-ui, -apple-system, sans-serif`;
    if (school.address) {
      wrapText(ctx, school.address, rightW - Math.round(10 * s), 3).forEach((line) => {
        ctx.fillText(line, rightCx, cy);
        cy += Math.round(19 * s);
      });
    }
    if (school.phone) {
      cy += Math.round(4 * s);
      ctx.fillStyle = config.textColor;
      ctx.font = `600 ${Math.round(14 * s)}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(`Telp: ${school.phone}`, rightCx, cy);
      cy += Math.round(19 * s);
    }
    if (school.whatsapp) {
      ctx.fillStyle = config.textColor;
      ctx.font = `600 ${Math.round(14 * s)}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(`WA: ${school.whatsapp}`, rightCx, cy);
      cy += Math.round(19 * s);
    }
    if (school.email) {
      ctx.fillStyle = bodySubColor;
      ctx.font = `500 ${Math.round(14 * s)}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(school.email, rightCx, cy);
    }

    if (config.backFooterNote) {
      ctx.textAlign = 'center';
      ctx.fillStyle = bodySubColor;
      ctx.font = `italic 500 ${Math.round(14 * s)}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(wrapText(ctx, config.backFooterNote, width - leftX * 2, 1)[0] ?? '', cx, height - Math.round(52 * s));
    }
  }

  return canvas;
}

export async function canvasToPngBytes(canvas: HTMLCanvasElement, dpi = 300): Promise<Uint8Array> {
  const rawBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Gagal mengonversi kanvas ke PNG.'));
    }, 'image/png');
  });
  const bytes = new Uint8Array(await rawBlob.arrayBuffer());
  return dpi > 0 ? injectPngDpi(bytes, dpi) : bytes;
}

export async function canvasToPngBlob(canvas: HTMLCanvasElement, dpi = 300): Promise<Blob> {
  const bytes = await canvasToPngBytes(canvas, dpi);
  return new Blob([new Uint8Array(bytes)], { type: 'image/png' });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function sanitizeFilename(value: string): string {
  return (
    value
      .normalize('NFKD')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 60) || 'siswa'
  );
}

function drawStrapSegmentContent(
  ctx: CanvasRenderingContext2D,
  x: number,
  width: number,
  height: number,
  school: IdCardSchoolData,
  logo: HTMLImageElement | null,
  config: IdCardConfig,
  side: 'front' | 'back'
): void {
  const isDark = isDarkHex(config.strapColor);
  const ink = isDark ? '#ffffff' : '#0f172a';
  const subInk = isDark ? 'rgba(255,255,255,0.78)' : 'rgba(15,23,42,0.7)';
  const size = config.lanyardSize;
  const frontText = (config.lanyardText || school.schoolName).trim().toUpperCase();
  const backText = (
    config.lanyardBackText ||
    (school.npsn ? `${school.schoolName} • NPSN ${school.npsn}` : school.schoolName)
  )
    .trim()
    .toUpperCase();
  const cy = height / 2;

  ctx.save();
  ctx.translate(x, 0);

  if (side === 'back') {
    if (size === '10mm') {
      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.22)';
      ctx.beginPath();
      ctx.arc(width * 0.5, cy, Math.max(2, height * 0.08), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = subInk;
      ctx.font = `700 ${Math.round(height * (size === '30mm' ? 0.28 : 0.34))}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(backText, width / 2, cy);

      ctx.fillStyle = config.accentColor;
      ctx.beginPath();
      ctx.arc(width - height * 0.25, cy, Math.max(2.5, height * 0.06), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // ===== Sisi DEPAN (Luar) — otomatis mengikuti ukuran lanyard =====
  if (size === '10mm') {
    // 1 cm: sangat ramping, sablon 1 warna bersih tanpa logo/ornamen padat
    ctx.fillStyle = ink;
    ctx.font = `700 ${Math.round(height * 0.48)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(frontText, width / 2, cy + 1);

    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.5)' : 'rgba(15,23,42,0.4)';
    ctx.beginPath();
    ctx.arc(width - height * 0.4, cy, Math.max(2, height * 0.08), 0, Math.PI * 2);
    ctx.fill();
  } else if (size === '15mm') {
    // 1,5 cm: ringkas, logo kecil + teks 1 baris
    const logoSize = Math.round(height * 0.6);
    ctx.font = `800 ${Math.round(height * 0.38)}px system-ui, -apple-system, sans-serif`;
    const textW = ctx.measureText(frontText).width;
    const gap = Math.round(height * 0.16);
    const totalW = logoSize + gap + textW;
    const startX = (width - totalW) / 2;

    drawSchoolBadge(ctx, logo, school.schoolName, startX + logoSize / 2, cy, logoSize, config.primaryColor);
    ctx.fillStyle = ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(frontText, startX + logoSize + gap, cy + 1);

    ctx.fillStyle = config.accentColor;
    ctx.beginPath();
    ctx.arc(width - height * 0.3, cy, Math.max(3, height * 0.075), 0, Math.PI * 2);
    ctx.fill();
  } else if (size === '20mm') {
    // 2 cm: proporsi seimbang, logo + nama sekolah + pill/label kecil
    const logoSize = Math.round(height * 0.62);
    const fontSize = Math.round(height * 0.3);
    const subSize = Math.round(height * 0.16);
    const subLabel = (config.cardTitle || 'KARTU PELAJAR').toUpperCase();

    ctx.font = `800 ${fontSize}px system-ui, -apple-system, sans-serif`;
    const mainW = ctx.measureText(frontText).width;
    ctx.font = `600 ${subSize}px system-ui, -apple-system, sans-serif`;
    const subW = ctx.measureText(subLabel).width;
    const gap = Math.round(height * 0.18);
    const totalW = logoSize + gap + Math.max(mainW, subW);
    const startX = (width - totalW) / 2;

    drawSchoolBadge(ctx, logo, school.schoolName, startX + logoSize / 2, cy, logoSize, config.primaryColor);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = ink;
    ctx.font = `800 ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(frontText, startX + logoSize + gap, cy - height * 0.09);
    ctx.fillStyle = subInk;
    ctx.font = `600 ${subSize}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(subLabel, startX + logoSize + gap, cy + height * 0.16);

    ctx.fillStyle = config.accentColor;
    ctx.fillRect(width - 6, height * 0.28, 6, height * 0.44);
  } else if (size === '25mm') {
    // 2,5 cm: lebar & mencolok, logo + teks besar + info NPSN/subtitle + motif berlian
    const logoSize = Math.round(height * 0.64);
    const fontSize = Math.round(height * 0.28);
    const subSize = Math.round(height * 0.15);
    const subLabel = school.npsn ? `NPSN ${school.npsn} • ${config.cardTitle.toUpperCase()}` : config.cardTitle.toUpperCase();

    ctx.font = `800 ${fontSize}px system-ui, -apple-system, sans-serif`;
    const mainW = ctx.measureText(frontText).width;
    ctx.font = `700 ${subSize}px system-ui, -apple-system, sans-serif`;
    const subW = ctx.measureText(subLabel).width;
    const gap = Math.round(height * 0.2);
    const totalW = logoSize + gap + Math.max(mainW, subW);
    const startX = (width - totalW) / 2;

    drawSchoolBadge(ctx, logo, school.schoolName, startX + logoSize / 2, cy, logoSize, config.primaryColor);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = ink;
    ctx.font = `800 ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(frontText, startX + logoSize + gap, cy - height * 0.1);
    ctx.fillStyle = config.accentColor;
    ctx.font = `700 ${subSize}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(subLabel, startX + logoSize + gap, cy + height * 0.16);

    // Diamond separator
    const dx = width - height * 0.24;
    const dr = height * 0.09;
    ctx.save();
    ctx.translate(dx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = config.accentColor;
    ctx.fillRect(-dr / 2, -dr / 2, dr, dr);
    ctx.restore();
  } else {
    // 3 cm: ekstra lebar (medali / merchandise), motif penuh + logo besar + tagline
    const logoSize = Math.round(height * 0.66);
    const fontSize = Math.round(height * 0.28);
    const subSize = Math.round(height * 0.13);
    const subLabel = (
      config.lanyardBackText ||
      (school.npsn ? `NPSN ${school.npsn} • ${config.cardTitle}` : config.cardTitle)
    ).toUpperCase();

    ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
    const mainW = ctx.measureText(frontText).width;
    ctx.font = `700 ${subSize}px system-ui, -apple-system, sans-serif`;
    const subW = ctx.measureText(subLabel).width;
    const gap = Math.round(height * 0.22);
    const totalW = logoSize + gap + Math.max(mainW, subW);
    const startX = (width - totalW) / 2;

    drawSchoolBadge(ctx, logo, school.schoolName, startX + logoSize / 2, cy, logoSize, config.primaryColor);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = ink;
    ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(frontText, startX + logoSize + gap, cy - height * 0.11);
    ctx.fillStyle = subInk;
    ctx.font = `700 ${subSize}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(subLabel, startX + logoSize + gap, cy + height * 0.17);

    // Dual diamond crest separator
    const dx = width - height * 0.26;
    const dr = height * 0.11;
    ctx.save();
    ctx.translate(dx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = config.accentColor;
    ctx.lineWidth = Math.max(2, height * 0.02);
    ctx.strokeRect(-dr / 2, -dr / 2, dr, dr);
    ctx.fillStyle = config.accentColor;
    ctx.fillRect(-dr / 4, -dr / 4, dr / 2, dr / 2);
    ctx.restore();
  }

  ctx.restore();
}

function drawStrapBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  config: IdCardConfig
): void {
  const isDark = isDarkHex(config.strapColor);
  const size = config.lanyardSize;

  ctx.fillStyle = config.strapColor;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative pattern for wider straps
  if (size === '25mm' || size === '30mm' || config.template === 'islamic_geometric') {
    ctx.save();
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)';
    ctx.lineWidth = Math.max(1, height * 0.012);
    const step = Math.max(40, height * 0.85);
    for (let x = -height; x < width + height; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + height, height);
      ctx.stroke();
      if (size === '30mm') {
        ctx.beginPath();
        ctx.moveTo(x + height, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Accent edge trim scaled by strap width
  if (size === '20mm' || size === '25mm' || size === '30mm') {
    const band = Math.max(4, Math.round(height * (size === '30mm' ? 0.08 : 0.06)));
    ctx.fillStyle = config.accentColor;
    ctx.fillRect(0, 0, width, band);
    ctx.fillRect(0, height - band, width, band);
  }

  // Subtle stitch lines along both edges
  ctx.save();
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.16)';
  ctx.lineWidth = Math.max(1, height * 0.012);
  ctx.setLineDash([Math.max(6, height * 0.08), Math.max(5, height * 0.06)]);
  const inset = Math.round(height * (size === '10mm' ? 0.14 : 0.12));
  ctx.beginPath();
  ctx.moveTo(0, inset);
  ctx.lineTo(width, inset);
  ctx.moveTo(0, height - inset);
  ctx.lineTo(width, height - inset);
  ctx.stroke();
  ctx.restore();
}

/**
 * Merender 1 tile tekstur horizontal untuk dipetakan langsung ke tali `<Lanyard />` 3D.
 * Komponen Lanyard memutar tekstur ini 90° sehingga tingginya menjadi lebar tali.
 */
export async function renderLanyardStrapTile(
  school: IdCardSchoolData,
  config: IdCardConfig
): Promise<HTMLCanvasElement> {
  const sizeSpec = getLanyardSizeOption(config.lanyardSize);
  const height = Math.round(sizeSpec.widthMm * 10);
  const segWidth = Math.max(460, Math.round(height * (sizeSpec.id === '10mm' ? 5.6 : sizeSpec.id === '15mm' ? 4.8 : sizeSpec.id === '20mm' ? 4.0 : 3.5)));
  const canvas = document.createElement('canvas');
  canvas.width = segWidth;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const logo = sizeSpec.id === '10mm' ? null : await loadCorsImage(school.logoUrl);
  drawStrapBackground(ctx, canvas.width, canvas.height, config);
  drawStrapSegmentContent(ctx, 0, segWidth, height, school, logo, config, 'front');
  return canvas;
}

async function renderLanyardStrapCanvas(
  school: IdCardSchoolData,
  config: IdCardConfig,
  side: 'front' | 'back',
  targetWidthPx: number,
  targetHeightPx: number
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = targetWidthPx;
  canvas.height = targetHeightPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const sizeSpec = getLanyardSizeOption(config.lanyardSize);
  const logo =
    side === 'front' && sizeSpec.id !== '10mm' ? await loadCorsImage(school.logoUrl) : null;

  drawStrapBackground(ctx, targetWidthPx, targetHeightPx, config);

  const safeEnd = Math.round(targetWidthPx * 0.035);
  const halfLen = targetWidthPx / 2 - safeEnd;
  const segRatio =
    sizeSpec.id === '10mm' ? 6.2 : sizeSpec.id === '15mm' ? 5.4 : sizeSpec.id === '20mm' ? 4.4 : 3.8;
  const rawSegW = Math.round(targetHeightPx * segRatio);
  const repeats = Math.max(2, Math.round(halfLen / rawSegW));
  const segW = halfLen / repeats;

  // Sisi kiri (dibaca tegak saat tergantung di dada kiri)
  for (let i = 0; i < repeats; i++) {
    drawStrapSegmentContent(ctx, safeEnd + i * segW, segW, targetHeightPx, school, logo, config, side);
  }

  // Sisi kanan (diputar 180° agar tegak di dada kanan saat melingkari leher)
  ctx.save();
  ctx.translate(targetWidthPx, targetHeightPx);
  ctx.rotate(Math.PI);
  for (let i = 0; i < repeats; i++) {
    drawStrapSegmentContent(ctx, safeEnd + i * segW, segW, targetHeightPx, school, logo, config, side);
  }
  ctx.restore();

  // Penanda garis lipat tengah & batas jahit kait
  const guideColor = isDarkHex(config.strapColor)
    ? 'rgba(255,255,255,0.45)'
    : 'rgba(15,23,42,0.35)';
  ctx.save();
  ctx.strokeStyle = guideColor;
  ctx.lineWidth = Math.max(1.5, targetHeightPx * 0.014);
  ctx.setLineDash([Math.max(5, targetHeightPx * 0.08), Math.max(4, targetHeightPx * 0.06)]);
  ctx.beginPath();
  ctx.moveTo(targetWidthPx / 2, 0);
  ctx.lineTo(targetWidthPx / 2, targetHeightPx);
  ctx.moveTo(safeEnd, 0);
  ctx.lineTo(safeEnd, targetHeightPx);
  ctx.moveTo(targetWidthPx - safeEnd, 0);
  ctx.lineTo(targetWidthPx - safeEnd, targetHeightPx);
  ctx.stroke();
  ctx.restore();

  return canvas;
}

/**
 * Pratinjau cepat desain tali lanyard depan / belakang dengan rasio fisik akurat.
 */
export async function renderLanyardStrapPreview(
  school: IdCardSchoolData,
  config: IdCardConfig,
  side: 'front' | 'back'
): Promise<HTMLCanvasElement> {
  const sizeSpec = getLanyardSizeOption(config.lanyardSize);
  const previewW = 1600;
  const previewH = Math.max(44, Math.round((previewW * sizeSpec.widthCm) / sizeSpec.exportLengthCm));
  return renderLanyardStrapCanvas(school, config, side, previewW, previewH);
}

/**
 * Ekspor bentangan utuh desain tali lanyard depan / belakang siap cetak (200 DPI).
 */
export async function renderLanyardStrapPrint(
  school: IdCardSchoolData,
  config: IdCardConfig,
  side: 'front' | 'back'
): Promise<HTMLCanvasElement> {
  const sizeSpec = getLanyardSizeOption(config.lanyardSize);
  return renderLanyardStrapCanvas(
    school,
    config,
    side,
    sizeSpec.exportWidthPx,
    sizeSpec.exportHeightPx
  );
}
