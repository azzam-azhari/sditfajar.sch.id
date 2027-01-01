import { describe, expect, it } from 'vitest';
import { crc32, injectPngDpi } from './png-dpi';

function makeChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length, false);
  for (let i = 0; i < 4; i++) {
    out[4 + i] = type.charCodeAt(i);
  }
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)), false);
  return out;
}

function makeMinimalPng(): Uint8Array {
  const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdrData = new Uint8Array(13);
  const view = new DataView(ihdrData.buffer);
  view.setUint32(0, 100, false);
  view.setUint32(4, 100, false);
  ihdrData[8] = 8; // bit depth
  ihdrData[9] = 6; // RGBA
  const ihdr = makeChunk('IHDR', ihdrData);
  const iend = makeChunk('IEND', new Uint8Array(0));
  const out = new Uint8Array(sig.length + ihdr.length + iend.length);
  out.set(sig, 0);
  out.set(ihdr, sig.length);
  out.set(iend, sig.length + ihdr.length);
  return out;
}

describe('png-dpi', () => {
  it('injects valid pHYs chunk for 300 DPI right after IHDR', () => {
    const input = makeMinimalPng();
    const output = injectPngDpi(input, 300);

    // 8 (sig) + 25 (IHDR) = 33
    const physOffset = 33;
    const view = new DataView(output.buffer, output.byteOffset, output.byteLength);
    expect(view.getUint32(physOffset, false)).toBe(9);
    const type = String.fromCharCode(
      output[physOffset + 4],
      output[physOffset + 5],
      output[physOffset + 6],
      output[physOffset + 7]
    );
    expect(type).toBe('pHYs');
    expect(view.getUint32(physOffset + 8, false)).toBe(11811);
    expect(view.getUint32(physOffset + 12, false)).toBe(11811);
    expect(output[physOffset + 16]).toBe(1);
    expect(view.getUint32(physOffset + 17, false)).toBe(
      crc32(output.subarray(physOffset + 4, physOffset + 17))
    );
  });

  it('supports 200 DPI and replaces existing pHYs chunk cleanly', () => {
    const first = injectPngDpi(makeMinimalPng(), 300);
    const second = injectPngDpi(first, 200);
    expect(second.length).toBe(first.length);

    const view = new DataView(second.buffer, second.byteOffset, second.byteLength);
    expect(view.getUint32(41, false)).toBe(7874);
    expect(view.getUint32(45, false)).toBe(7874);
  });

  it('returns invalid bytes unchanged', () => {
    const invalid = new Uint8Array([1, 2, 3, 4]);
    expect(injectPngDpi(invalid, 300)).toBe(invalid);
  });
});
