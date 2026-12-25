// Discord signs every request it sends with the application's key: an Ed25519 signature, in hex,
// over the timestamp it sends followed by the body as it was sent. It is verified with the
// application's public key, which is no secret and is read from Discord with the bot's token; a
// request whose signature does not hold is answered 401 before anything of it is read, which is
// also what Discord tries the endpoint with when its address is saved. A request older or newer
// than five minutes is refused too, so that one caught on the way is not replayed.
import type { PluginContext } from "@skillcdn/console/plugin";

/** How far a request's timestamp may be from the console's clock. */
export const SKEW_SECONDS = 300;

function bytesOf(hex: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

export async function verifiedFromDiscord(
  ctx: PluginContext,
  publicKey: string,
  headers: Readonly<Record<string, string>>,
  body: string,
): Promise<boolean> {
  const signature = headers["x-signature-ed25519"] ?? "";
  const timestamp = headers["x-signature-timestamp"] ?? "";
  if (
    !/^[0-9a-fA-F]{128}$/.test(signature) ||
    !/^\d{1,12}$/.test(timestamp) ||
    !/^[0-9a-f]{64}$/.test(publicKey)
  ) {
    return false;
  }
  const now = Math.floor(ctx.now().getTime() / 1000);
  if (Math.abs(now - Number(timestamp)) > SKEW_SECONDS) {
    return false;
  }
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      bytesOf(publicKey),
      { name: "Ed25519" },
      false,
      ["verify"],
    );
    // The body as the console handed it over, in UTF-8 again: what was no UTF-8 fails, as it should.
    return await crypto.subtle.verify(
      "Ed25519",
      key,
      bytesOf(signature.toLowerCase()),
      new TextEncoder().encode(`${timestamp}${body}`),
    );
  } catch {
    return false;
  }
}
