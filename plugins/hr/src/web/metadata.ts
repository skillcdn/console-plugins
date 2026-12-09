// What a camera, a phone or an editor writes into a picture beside the image: where it was taken,
// when, on what, by whom. A picture is sent as it is where it needs no redrawing, so that a small
// screenshot keeps every pixel; what is beside the image is taken out of it first, by the layout
// of each type, and a picture whose layout is not what its type says is redrawn instead.

/** PNG's chunks of words and of the camera's data, and of when the picture was last changed. */
const PNG_DROPPED = new Set(["eXIf", "tEXt", "iTXt", "zTXt", "tIME"]);
/** WebP's chunks of the camera's data and of the editor's. */
const WEBP_DROPPED = new Set(["EXIF", "XMP "]);
/** GIF's application blocks that draw: how often it loops, and its colours. */
const GIF_KEPT_APPLICATIONS = new Set(["NETSCAPE2.0", "ANIMEXTS1.0", "ICCRGBG1012"]);
/** JPEG's segments of the camera's data and the editor's (APP1), the press's (APP13), and words. */
const JPEG_DROPPED = new Set([0xe1, 0xed, 0xfe]);

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function text(bytes: Uint8Array, from: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(from, from + length));
}

function joined(parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

function png(bytes: Uint8Array): Uint8Array<ArrayBuffer> | null {
  if (bytes.length < 8 || PNG_SIGNATURE.some((byte, at) => bytes[at] !== byte)) {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const kept: Uint8Array[] = [bytes.subarray(0, 8)];
  let at = 8;
  while (at < bytes.length) {
    if (at + 12 > bytes.length) {
      return null;
    }
    const length = view.getUint32(at);
    const end = at + 12 + length;
    if (end > bytes.length) {
      return null;
    }
    const type = text(bytes, at + 4, 4);
    if (!PNG_DROPPED.has(type)) {
      kept.push(bytes.subarray(at, end));
    }
    at = end;
    if (type === "IEND") {
      return joined(kept);
    }
  }
  return null;
}

function webp(bytes: Uint8Array): Uint8Array<ArrayBuffer> | null {
  if (bytes.length < 12 || text(bytes, 0, 4) !== "RIFF" || text(bytes, 8, 4) !== "WEBP") {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const kept: Uint8Array[] = [];
  let at = 12;
  while (at < bytes.length) {
    if (at + 8 > bytes.length) {
      return null;
    }
    const size = view.getUint32(at + 4, true);
    const end = at + 8 + size + (size % 2);
    if (end > bytes.length) {
      return null;
    }
    const type = text(bytes, at, 4);
    if (!WEBP_DROPPED.has(type)) {
      const chunk = bytes.slice(at, end);
      if (type === "VP8X" && size > 0) {
        // The header's flags say which chunks follow: the camera's data and the editor's no longer.
        chunk[8] = (chunk[8] ?? 0) & ~0x0c;
      }
      kept.push(chunk);
    }
    at = end;
  }
  const body = joined(kept);
  const header = new Uint8Array(12);
  header.set(bytes.subarray(0, 12));
  new DataView(header.buffer).setUint32(4, body.length + 4, true);
  return joined([header, body]);
}

/** The end of the sub-blocks that begin at `at`, past the empty one that closes them; -1 if cut. */
function subBlocksEnd(bytes: Uint8Array, at: number): number {
  let cursor = at;
  while (cursor < bytes.length) {
    const size = bytes[cursor] ?? 0;
    cursor += 1 + size;
    if (size === 0) {
      return cursor <= bytes.length ? cursor : -1;
    }
  }
  return -1;
}

function colourTable(packed: number): number {
  return (packed & 0x80) === 0 ? 0 : 3 * 2 ** ((packed & 0x07) + 1);
}

function gif(bytes: Uint8Array): Uint8Array<ArrayBuffer> | null {
  const signature = text(bytes, 0, 6);
  if (bytes.length < 13 || (signature !== "GIF87a" && signature !== "GIF89a")) {
    return null;
  }
  let at = 13 + colourTable(bytes[10] ?? 0);
  const kept: Uint8Array[] = [bytes.subarray(0, at)];
  while (at < bytes.length) {
    const introducer = bytes[at];
    if (introducer === 0x3b) {
      kept.push(bytes.subarray(at, at + 1));
      return joined(kept);
    }
    if (introducer === 0x2c) {
      const start = at + 10 + colourTable(bytes[at + 9] ?? 0) + 1;
      const end = start > bytes.length ? -1 : subBlocksEnd(bytes, start);
      if (end < 0) {
        return null;
      }
      kept.push(bytes.subarray(at, end));
      at = end;
      continue;
    }
    if (introducer !== 0x21 || at + 2 > bytes.length) {
      return null;
    }
    const label = bytes[at + 1];
    const end = subBlocksEnd(bytes, at + 2);
    if (end < 0) {
      return null;
    }
    const application = label === 0xff && bytes[at + 2] === 11 ? text(bytes, at + 3, 11) : null;
    const dropped =
      label === 0xfe || (label === 0xff && !GIF_KEPT_APPLICATIONS.has(application ?? ""));
    if (!dropped) {
      kept.push(bytes.subarray(at, end));
    }
    at = end;
  }
  return null;
}

function jpeg(bytes: Uint8Array): Uint8Array<ArrayBuffer> | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return null;
  }
  const kept: Uint8Array[] = [bytes.subarray(0, 2)];
  let at = 2;
  while (at + 4 <= bytes.length) {
    if (bytes[at] !== 0xff) {
      return null;
    }
    const marker = bytes[at + 1] ?? 0;
    if (marker === 0xda) {
      // The scan, and what follows it, is the image itself.
      kept.push(bytes.subarray(at));
      return joined(kept);
    }
    const length = ((bytes[at + 2] ?? 0) << 8) | (bytes[at + 3] ?? 0);
    const end = at + 2 + length;
    if (length < 2 || end > bytes.length) {
      return null;
    }
    if (!JPEG_DROPPED.has(marker)) {
      kept.push(bytes.subarray(at, end));
    }
    at = end;
  }
  return null;
}

/**
 * A picture's bytes with nothing beside the image, or null where its layout is not its type's,
 * which is then redrawn rather than sent.
 */
export function withoutMetadata(bytes: Uint8Array, type: string): Uint8Array<ArrayBuffer> | null {
  switch (type) {
    case "image/png":
      return png(bytes);
    case "image/webp":
      return webp(bytes);
    case "image/gif":
      return gif(bytes);
    case "image/jpeg":
      return jpeg(bytes);
    default:
      return null;
  }
}
