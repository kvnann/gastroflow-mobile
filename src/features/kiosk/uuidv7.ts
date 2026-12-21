const RANDOM_BYTES = 10;

/**
 * UUIDv7 (RFC 9562): 48-bit millisecond timestamp, version 7, variant 10, 74 random bits.
 * Ids made on the tablet sort by creation time and survive a resend unchanged.
 */
export function uuidv7(nowMs: number, random: Uint8Array): string {
  if (random.length !== RANDOM_BYTES) throw new RangeError('uuidv7 needs 10 random bytes');
  const bytes = new Uint8Array(16);
  // Divisions, not shifts: the timestamp has 48 bits and bit operators work on 32.
  for (let i = 5, rest = nowMs; i >= 0; i -= 1, rest = Math.floor(rest / 256))
    bytes[i] = rest % 256;
  bytes.set(random, 6);
  bytes[6] = 0x70 | ((bytes[6] ?? 0) & 0x0f);
  bytes[8] = 0x80 | ((bytes[8] ?? 0) & 0x3f);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
