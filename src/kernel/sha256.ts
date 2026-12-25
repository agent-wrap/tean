/**
 * SHA-256 (FIPS 180-4). The checker also runs in the book's browser
 * sandbox, where there is no synchronous hash to import. Tested against
 * the published vectors in tests/holes.test.ts.
 */

/** The first 32 bits of the fractional part of the nth root of each prime. */
function primeRoots(count: number, root: 2 | 3): Uint32Array {
  const out = new Uint32Array(count);
  let found = 0;
  for (let n = 2; found < count; n++) {
    let prime = true;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) prime = false;
    if (!prime) continue;
    // Integer root of n * 2^(32 * root), exact, by bisection.
    const target = BigInt(n) << BigInt(32 * root);
    let lo = 0n;
    let hi = 1n << 40n;
    while (hi - lo > 1n) {
      const mid = (lo + hi) >> 1n;
      if (mid ** BigInt(root) <= target) lo = mid;
      else hi = mid;
    }
    out[found++] = Number(lo & 0xffffffffn);
  }
  return out;
}

const K = primeRoots(64, 3);
const H0 = primeRoots(8, 2);

const rotr = (x: number, n: number): number => (x >>> n) | (x << (32 - n));

export function sha256(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const blocks = Math.ceil((bytes.length + 9) / 64);
  const data = new Uint8Array(blocks * 64);
  data.set(bytes);
  data[bytes.length] = 0x80;
  const view = new DataView(data.buffer);
  view.setUint32(data.length - 8, Math.floor(bytes.length / 0x20000000));
  view.setUint32(data.length - 4, (bytes.length << 3) >>> 0);

  const h = Uint32Array.from(H0);
  const w = new Uint32Array(64);
  for (let block = 0; block < data.length; block += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(block + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15]!;
      const b = w[i - 2]!;
      const s0 = rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3);
      const s1 = rotr(b, 17) ^ rotr(b, 19) ^ (b >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) | 0;
    }
    const v = Array.from(h);
    for (let i = 0; i < 64; i++) {
      const e = v[4]!;
      const a = v[0]!;
      const ch = (e & v[5]!) ^ (~e & v[6]!);
      const maj = (a & v[1]!) ^ (a & v[2]!) ^ (v[1]! & v[2]!);
      const t1 = (v[7]! + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ch + K[i]! + w[i]!) | 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + maj) | 0;
      v.pop();
      v.unshift((t1 + t2) | 0);
      v[4] = (v[4]! + t1) | 0;
    }
    for (let i = 0; i < 8; i++) h[i] = h[i]! + v[i]!;
  }
  return Array.from(h, (x) => x.toString(16).padStart(8, "0")).join("");
}
