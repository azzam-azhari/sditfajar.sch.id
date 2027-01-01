const PNG_SIGNATURE = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function writeUint32BE(target: Uint8Array, offset: number, value: number): void {
  const v = value >>> 0;
  target[offset] = (v >>> 24) & 0xff;
  target[offset + 1] = (v >>> 16) & 0xff;
  target[offset + 2] = (v >>> 8) & 0xff;
  target[offset + 3] = v & 0xff;
}

function hasPngSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 8) return false;
  for (let i = 0; i < 8; i++) {
    if (bytes[i] !== PNG_SIGNATURE[i]) return false;
  }
  return true;
}

function buildPhysChunk(dpi: number): Uint8Array {
  const ppu = Math.round(dpi / 0.0254); // pixels per meter
  const chunk = new Uint8Array(4 + 4 + 9 + 4); // length + type + data + crc
  writeUint32BE(chunk, 0, 9);
  // 'pHYs'
  chunk[4] = 0x70;
  chunk[5] = 0x48;
  chunk[6] = 0x59;
  chunk[7] = 0x73;
  writeUint32BE(chunk, 8, ppu);
  writeUint32BE(chunk, 12, ppu);
  chunk[16] = 1; // unit = meter
  const checksum = crc32(chunk.subarray(4, 17));
  writeUint32BE(chunk, 17, checksum);
  return chunk;
}

/**
 * Menyisipkan metadata resolusi fisik DPI (chunk `pHYs`) ke dalam bytes PNG
 * sehingga software cetak (CorelDRAW, Photoshop, Word, dsb.) langsung membaca
 * ukuran fisik dalam cm/mm secara akurat.
 */
export function injectPngDpi(pngBytes: Uint8Array, dpi: number): Uint8Array {
  if (!Number.isFinite(dpi) || dpi <= 0 || !hasPngSignature(pngBytes)) {
    return pngBytes;
  }

  const physChunk = buildPhysChunk(dpi);
  const parts: Uint8Array[] = [PNG_SIGNATURE];
  let inserted = false;
  let offset = 8;

  while (offset + 12 <= pngBytes.length) {
    const length = readUint32BE(pngBytes, offset);
    const totalLength = 12 + length;
    if (offset + totalLength > pngBytes.length) {
      return pngBytes;
    }

    const type = String.fromCharCode(
      pngBytes[offset + 4],
      pngBytes[offset + 5],
      pngBytes[offset + 6],
      pngBytes[offset + 7]
    );

    if (type !== 'pHYs') {
      parts.push(pngBytes.subarray(offset, offset + totalLength));
    }

    if (type === 'IHDR' && !inserted) {
      parts.push(physChunk);
      inserted = true;
    }

    offset += totalLength;
    if (type === 'IEND') break;
  }

  if (!inserted) return pngBytes;

  const totalSize = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(totalSize);
  let cursor = 0;
  for (const part of parts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  return output;
}
