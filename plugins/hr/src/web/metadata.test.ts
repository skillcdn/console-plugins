// What a picture carries beside its image is taken out before it is sent, by each type's layout;
// a picture whose layout is not its type's is answered as such, to be redrawn.
import { describe, expect, it } from "vitest";
import { withoutMetadata } from "./metadata.js";

const ascii = (words: string): number[] => [...words].map((letter) => letter.charCodeAt(0));
const bytesOf = (...parts: (readonly number[])[]): Uint8Array => new Uint8Array(parts.flat());
const be32 = (value: number): number[] => [
  (value >>> 24) & 0xff,
  (value >>> 16) & 0xff,
  (value >>> 8) & 0xff,
  value & 0xff,
];
const le32 = (value: number): number[] => be32(value).reverse();
const GPS = ascii("GPS 37.5665N 126.9780E");

const pngChunk = (type: string, data: readonly number[]): number[] => [
  ...be32(data.length),
  ...ascii(type),
  ...data,
  0,
  0,
  0,
  0,
];
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const IHDR = pngChunk("IHDR", [0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0]);
const IDAT = pngChunk("IDAT", [1, 2, 3]);
const IEND = pngChunk("IEND", []);

const webpChunk = (type: string, data: readonly number[]): number[] => [
  ...ascii(type),
  ...le32(data.length),
  ...data,
  ...(data.length % 2 === 1 ? [0] : []),
];
const riff = (...chunks: (readonly number[])[]): Uint8Array => {
  const body = chunks.flat();
  return bytesOf(ascii("RIFF"), le32(body.length + 4), ascii("WEBP"), body);
};

const gifApplication = (name: string, data: readonly number[]): number[] => [
  0x21,
  0xff,
  11,
  ...ascii(name),
  data.length,
  ...data,
  0,
];
const GIF_HEAD = [...ascii("GIF89a"), 1, 0, 1, 0, 0x80, 0, 0, 0, 0, 0, 255, 255, 255];
const LOOP = gifApplication("NETSCAPE2.0", [1, 0, 0]);
const FRAME = [0x21, 0xf9, 4, 0, 10, 0, 0, 0, 0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x4c, 1, 0];

const jpegSegment = (marker: number, data: readonly number[]): number[] => [
  0xff,
  marker,
  ((data.length + 2) >> 8) & 0xff,
  (data.length + 2) & 0xff,
  ...data,
];
const JFIF = jpegSegment(0xe0, [...ascii("JFIF"), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]);
const SCAN = [0xff, 0xda, 0, 2, 9, 9, 9, 0xff, 0xd9];

const contains = (bytes: Uint8Array | null, words: readonly number[]): boolean =>
  bytes !== null && new TextDecoder("latin1").decode(bytes).includes(String.fromCharCode(...words));

describe("a picture without what is written beside its image", () => {
  it("takes a PNG's words, camera data and time out, and keeps its image to the end", () => {
    const picture = bytesOf(
      PNG_SIGNATURE,
      IHDR,
      pngChunk("tEXt", [...ascii("Comment"), 0, ...GPS]),
      pngChunk("eXIf", GPS),
      pngChunk("iTXt", [...ascii("XML:com.adobe.xmp"), 0, 0, 0, 0, 0, ...GPS]),
      pngChunk("zTXt", [...ascii("Raw"), 0, 0, ...GPS]),
      pngChunk("tIME", [7, 234, 11, 6, 9, 0, 0]),
      IDAT,
      IEND,
      GPS,
    );
    const bare = withoutMetadata(picture, "image/png");
    expect(bare).toEqual(bytesOf(PNG_SIGNATURE, IHDR, IDAT, IEND));
    expect(contains(bare, GPS)).toBe(false);
  });

  it("takes a WebP's camera data and the editor's out, and says so in its header", () => {
    const picture = riff(
      webpChunk("VP8X", [0x10 | 0x08 | 0x04, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
      webpChunk("VP8L", [1, 2, 3]),
      webpChunk("EXIF", GPS),
      webpChunk("XMP ", GPS),
    );
    const bare = withoutMetadata(picture, "image/webp");
    expect(bare).toEqual(
      riff(webpChunk("VP8X", [0x10, 0, 0, 0, 0, 0, 0, 0, 0, 0]), webpChunk("VP8L", [1, 2, 3])),
    );
    expect(contains(bare, GPS)).toBe(false);
  });

  it("takes a GIF's words and an editor's blocks out, keeping how it loops and every frame", () => {
    const picture = bytesOf(
      GIF_HEAD,
      LOOP,
      [0x21, 0xfe, GPS.length, ...GPS, 0],
      gifApplication("XMP DataXMP", GPS),
      FRAME,
      FRAME,
      [0x3b],
      GPS,
    );
    const bare = withoutMetadata(picture, "image/gif");
    expect(bare).toEqual(bytesOf(GIF_HEAD, LOOP, FRAME, FRAME, [0x3b]));
    expect(contains(bare, GPS)).toBe(false);
  });

  it("takes a JPEG's camera data, the press's and its words out, and keeps the scan whole", () => {
    const picture = bytesOf(
      [0xff, 0xd8],
      JFIF,
      jpegSegment(0xe1, [...ascii("Exif"), 0, 0, ...GPS]),
      jpegSegment(0xed, GPS),
      jpegSegment(0xfe, GPS),
      SCAN,
    );
    const bare = withoutMetadata(picture, "image/jpeg");
    expect(bare).toEqual(bytesOf([0xff, 0xd8], JFIF, SCAN));
  });

  it("answers nothing for a picture whose layout is not its type's, to be redrawn", () => {
    const png = bytesOf(PNG_SIGNATURE, IHDR, IDAT, IEND);
    for (const [bytes, type] of [
      [png.subarray(0, png.length - 3), "image/png"],
      [bytesOf(PNG_SIGNATURE, IHDR, IDAT), "image/png"],
      [bytesOf([0x89], ascii("PNX"), IHDR), "image/png"],
      [bytesOf(PNG_SIGNATURE, be32(0xffffffff), ascii("IDAT")), "image/png"],
      [png, "image/webp"],
      [riff(webpChunk("VP8L", [1, 2, 3])).subarray(0, 20), "image/webp"],
      [bytesOf(GIF_HEAD, LOOP, FRAME), "image/gif"],
      [bytesOf(GIF_HEAD, [0x21, 0xfe, 200, 1, 2]), "image/gif"],
      [bytesOf(GIF_HEAD, [0x00]), "image/gif"],
      [bytesOf([0xff, 0xd8], [0xff, 0xe1, 0xff, 0xff, 1]), "image/jpeg"],
      [png, "image/svg+xml"],
      [new Uint8Array(0), "image/png"],
    ] as const) {
      expect(withoutMetadata(bytes, type)).toBe(null);
    }
  });
});
