// Small animated GIF encoder (GIF89a): one shared 256-colour palette built
// from the frames themselves, LZW compression, loops forever.
// Usage: const bytes = encodeGif(width, height, [rgbaArray, ...], delayCs)
(function (root) {
  class Bytes {
    constructor() { this.a = new Uint8Array(1 << 16); this.n = 0; }
    byte(b) {
      if (this.n === this.a.length) { const t = new Uint8Array(this.a.length * 2); t.set(this.a); this.a = t; }
      this.a[this.n++] = b;
    }
    word(w) { this.byte(w & 255); this.byte((w >> 8) & 255); }
    str(s) { for (const c of s) this.byte(c.charCodeAt(0)); }
    done() { return this.a.slice(0, this.n); }
  }

  // Palette: the 256 most common colours (bucketed to 5 bits a channel).
  function buildPalette(frames) {
    const cnt = new Uint32Array(32768), sr = new Float64Array(32768), sg = new Float64Array(32768), sb = new Float64Array(32768);
    for (const f of frames) {
      for (let j = 0; j < f.length; j += 4) {
        const k = ((f[j] >> 3) << 10) | ((f[j + 1] >> 3) << 5) | (f[j + 2] >> 3);
        cnt[k]++; sr[k] += f[j]; sg[k] += f[j + 1]; sb[k] += f[j + 2];
      }
    }
    const used = [];
    for (let k = 0; k < 32768; k++) if (cnt[k]) used.push(k);
    used.sort((a, b) => cnt[b] - cnt[a]);
    const pal = used.slice(0, 256).map(k => [sr[k] / cnt[k] | 0, sg[k] / cnt[k] | 0, sb[k] / cnt[k] | 0]);
    while (pal.length < 256) pal.push([0, 0, 0]);
    return pal;
  }

  function mapper(pal) {
    const cache = new Int16Array(32768).fill(-1);
    return k => {
      let v = cache[k];
      if (v >= 0) return v;
      const r = ((k >> 10) << 3) + 4, g = (((k >> 5) & 31) << 3) + 4, b = ((k & 31) << 3) + 4;
      let best = 0, bd = Infinity;
      for (let i = 0; i < 256; i++) {
        const p = pal[i], d = (p[0] - r) ** 2 * 3 + (p[1] - g) ** 2 * 4 + (p[2] - b) ** 2 * 2;
        if (d < bd) { bd = d; best = i; }
      }
      cache[k] = best;
      return best;
    };
  }

  function lzw(out, idx) {
    const minCode = 8, clear = 256, eoi = 257;
    let size = 9, next = 258, cur = 0, bits = 0, table = new Map();
    const block = new Uint8Array(255); let bl = 0;
    const flush = () => { if (bl) { out.byte(bl); for (let i = 0; i < bl; i++) out.byte(block[i]); bl = 0; } };
    const put = c => {
      cur |= c << bits; bits += size;
      while (bits >= 8) { block[bl++] = cur & 255; if (bl === 255) flush(); cur >>>= 8; bits -= 8; }
    };
    out.byte(minCode);
    put(clear);
    let code = idx[0];
    for (let i = 1; i < idx.length; i++) {
      const k = idx[i], key = (code << 8) | k, f = table.get(key);
      if (f !== undefined) { code = f; continue; }
      put(code);
      if (next === 4096) { put(clear); table = new Map(); next = 258; size = 9; }
      else { if (next >= (1 << size)) size++; table.set(key, next++); }
      code = k;
    }
    put(code); put(eoi);
    if (bits > 0) { block[bl++] = cur & 255; if (bl === 255) flush(); }
    flush();
    out.byte(0);
  }

  // frames: array of RGBA Uint8ClampedArray; delay in 1/100 s.
  // onProgress(i, n) may return a promise (used to let the page repaint).
  async function encodeGif(w, h, frames, delay, onProgress) {
    const pal = buildPalette(frames), near = mapper(pal), out = new Bytes();
    out.str('GIF89a'); out.word(w); out.word(h); out.byte(0xF7); out.byte(0); out.byte(0);
    for (const p of pal) { out.byte(p[0]); out.byte(p[1]); out.byte(p[2]); }
    out.byte(0x21); out.byte(0xFF); out.byte(11); out.str('NETSCAPE2.0'); out.byte(3); out.byte(1); out.word(0); out.byte(0);
    const idx = new Uint8Array(w * h);
    for (let n = 0; n < frames.length; n++) {
      const f = frames[n];
      for (let i = 0, j = 0; i < idx.length; i++, j += 4) idx[i] = near(((f[j] >> 3) << 10) | ((f[j + 1] >> 3) << 5) | (f[j + 2] >> 3));
      out.byte(0x21); out.byte(0xF9); out.byte(4); out.byte(0x04); out.word(delay); out.byte(0); out.byte(0);
      out.byte(0x2C); out.word(0); out.word(0); out.word(w); out.word(h); out.byte(0);
      lzw(out, idx);
      if (onProgress) await onProgress(n + 1, frames.length);
    }
    out.byte(0x3B);
    return out.done();
  }

  root.encodeGif = encodeGif;
})(typeof window !== 'undefined' ? window : globalThis);
