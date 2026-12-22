/* core/crypto: SHA-256 hashing and key stretching (used for PINs). */

/* ---- SHA-256 (used for PIN hashes; works offline and on file://) ---- */
/* the SHA-256 constants, worked out once */
const K = [],
  H0 = [];
{
  let n = 2,
    c = 0;
  const prime = (x) => {
      for (let i = 2; i * i <= x; i++) if (x % i == 0) return false;
      return true;
    },
    frac = (x) => ((x - (x | 0)) * 4294967296) | 0;
  while (c < 64) {
    if (prime(n)) {
      if (c < 8) H0[c] = frac(Math.pow(n, 1 / 2));
      K[c] = frac(Math.pow(n, 1 / 3));
      c++;
    }
    n++;
  }
}
export function sha256(str) {
  const H = H0.slice();
  const b = unescape(encodeURIComponent(str)),
    l = b.length * 8,
    w = [];
  for (let i = 0; i < b.length; i++) w[i >> 2] |= b.charCodeAt(i) << ((3 - (i % 4)) * 8);
  w[l >> 5] |= 0x80 << (24 - (l % 32));
  w[(((l + 64) >> 9) << 4) + 15] = l;
  const r = (x, k) => (x >>> k) | (x << (32 - k));
  for (let j = 0; j < w.length; j += 16) {
    const W = new Int32Array(64);
    for (let k = 0; k < 16; k++) W[k] = w[j + k] | 0;
    /* (optimisation) the eight working values in plain variables: PIN checks hash thousands of times over, and moving
       them along an array (unshift and pop) on every step made that several times slower. Same result. */
    let [A, B, C, D, E, F, G, X] = H;
    for (let i = 0; i < 64; i++) {
      if (i >= 16) {
        const a = W[i - 15],
          d = W[i - 2];
        W[i] = (W[i - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + W[i - 7] + (r(d, 17) ^ r(d, 19) ^ (d >>> 10))) | 0;
      }
      const t1 = (X + (r(E, 6) ^ r(E, 11) ^ r(E, 25)) + ((E & F) ^ (~E & G)) + K[i] + W[i]) | 0,
        t2 = ((r(A, 2) ^ r(A, 13) ^ r(A, 22)) + ((A & B) ^ (A & C) ^ (B & C))) | 0;
      X = G;
      G = F;
      F = E;
      E = (D + t1) | 0;
      D = C;
      C = B;
      B = A;
      A = (t1 + t2) | 0;
    }
    const h = [A, B, C, D, E, F, G, X];
    for (let i = 0; i < 8; i++) H[i] = (H[i] + h[i]) | 0;
  }
  return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}

/** Key stretching: the secret hashed with its salt over and over, so that trying every possible PIN against
    a stolen copy of the data takes thousands of times longer than one plain hash would. */
export function stretch(secret, salt, rounds) {
  let h = sha256(salt + ':' + secret);
  for (let i = 1; i < rounds; i++) h = sha256(h + ':' + salt + ':' + secret);
  return h;
}
/** a random salt (from the browser's secure random numbers) */
export function randomSalt() {
  const a = new Uint8Array(16);
  crypto.getRandomValues(a);
  return [...a].map((x) => x.toString(16).padStart(2, '0')).join('');
}
