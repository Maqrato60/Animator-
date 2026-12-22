// Figures: animals and things the AI draws from parts (our own shapes, no emoji, no outside art).
// A figure is a 'sketch' body with child 'sketch' parts (legs, head, tail, wings, fins) parented to it,
// so every part can be selected, edited in Edit Mode and animated on its own.
(() => {
  const LINE = '#2b2d42', W = 3;
  const TAU = Math.PI * 2;
  const r1 = v => Math.round(v * 10) / 10;
  // ---- shape helpers (points in local pixels, y down, figure faces right) ----
  function ell(cx, cy, rx, ry, n = 20, rot = 0) {
    const c = Math.cos(rot), s = Math.sin(rot), out = [];
    for (let i = 0; i < n; i++) { const a = i / n * TAU, x = Math.cos(a) * rx, y = Math.sin(a) * ry; out.push([r1(cx + x * c - y * s), r1(cy + x * s + y * c)]); }
    return out;
  }
  function fluffy(cx, cy, rx, ry, bumps = 12) {       // wool, clouds of hair
    const out = [];
    for (let i = 0; i < bumps * 3; i++) { const a = i / (bumps * 3) * TAU, k = 1 + (i % 3 === 1 ? 0.09 : 0); out.push([r1(cx + Math.cos(a) * rx * k), r1(cy + Math.sin(a) * ry * k)]); }
    return out;
  }
  const shade = (hex, k) => {
    const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
    return '#' + ((f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0');
  };
  const fill = (pts, color, opt = {}) => ({ pts, color: opt.line || LINE, w: opt.w ?? W, smooth: opt.smooth ?? true, closed: true, fill: color });
  const line = (pts, color, w, smooth = true) => ({ pts, color, w, smooth, closed: false, fill: null });
  const dot = (x, y, r, color = LINE) => fill(ell(x, y, r, r, 10), color, { w: 0 });
  // a limb from (0,0) down to length len, thick w, with a foot
  function limb(len, w, color, foot, footKind) {
    const st = [fill([[-w / 2, -2], [w / 2, -2], [w * 0.42, len], [-w * 0.42, len]], color, { smooth: false })];
    if (footKind === 'hoof') st.push(fill([[-w * 0.5, len - 3], [w * 0.5, len - 3], [w * 0.55, len + 6], [-w * 0.55, len + 6]], foot || '#3b2f2f', { smooth: false }));
    else if (footKind === 'paw') st.push(fill(ell(w * 0.15, len + 1, w * 0.62, w * 0.42, 12), foot || color));
    else if (footKind === 'claw') st.push(line([[0, len], [w * 0.9, len + 4]], '#e8a33d', 3, false), line([[0, len], [-w * 0.2, len + 5]], '#e8a33d', 3, false));
    return st;
  }

  // ---- four-legged animals ----
  const QUAD = {
    cow: { c: '#ffffff', spots: '#2b2d42', body: [78, 40], legs: [52, 17], hoof: 1, neck: [26, 18, -0.5], head: [24, 19], snout: ['#f4a7b9', 15, 11], ears: 'side', horns: 'cow', tail: 'tuft', udder: '#f4a7b9' },
    horse: { c: '#8d5a3b', body: [72, 34], legs: [68, 13], hoof: 1, neck: [48, 22, -1.0], head: [26, 14, 0.5], snout: ['#6d4330', 12, 10], ears: 'pointy', mane: '#3b2618', tail: 'hair', tailC: '#3b2618' },
    donkey: { c: '#9e9e9e', body: [64, 32], legs: [52, 12], hoof: 1, neck: [36, 20, -0.9], head: [24, 14, 0.5], snout: ['#e0e0e0', 12, 10], ears: 'long', mane: '#555', tail: 'tuft' },
    zebra: { c: '#ffffff', stripes: '#2b2d42', body: [70, 33], legs: [64, 12], hoof: 1, neck: [44, 21, -1.0], head: [25, 13, 0.5], snout: ['#2b2d42', 11, 9], ears: 'pointy', mane: '#2b2d42', tail: 'tuft' },
    dog: { c: '#c68642', body: [52, 24], legs: [34, 12], foot: 'paw', neck: [16, 14, -0.7], head: [20, 17], snout: ['#a86b33', 13, 9], nose: 1, ears: 'floppy', earC: '#8a5427', tail: 'up' },
    wolf: { c: '#8d99ae', belly: '#d9dee6', body: [56, 24], legs: [38, 12], foot: 'paw', neck: [18, 15, -0.6], head: [20, 15], snout: ['#cfd6e0', 16, 8], nose: 1, ears: 'pointy', tail: 'bushy' },
    fox: { c: '#f2711c', belly: '#ffffff', body: [50, 22], legs: [30, 10], foot: 'paw', footC: '#2b2d42', neck: [14, 13, -0.6], head: [19, 14], snout: ['#ffffff', 16, 7], nose: 1, ears: 'pointy', tail: 'bushy', tailTip: '#ffffff' },
    cat: { c: '#f4a259', stripes: '#d9822b', body: [46, 20], legs: [30, 9], foot: 'paw', neck: [12, 12, -0.8], head: [18, 16], nose: 1, ears: 'pointy', whiskers: 1, tail: 'up' },
    lion: { c: '#e9b44c', body: [64, 30], legs: [42, 15], foot: 'paw', neck: [14, 18, -0.5], head: [22, 20], snout: ['#f6d28c', 13, 10], nose: 1, ears: 'round', mane: '#a0522d', maneRound: 1, tail: 'tuft', tailC: '#e9b44c' },
    tiger: { c: '#f28c28', stripes: '#2b2d42', belly: '#ffffff', body: [64, 28], legs: [40, 15], foot: 'paw', neck: [14, 17, -0.5], head: [22, 19], snout: ['#ffffff', 13, 10], nose: 1, ears: 'round', whiskers: 1, tail: 'long' },
    bear: { c: '#7b4b2a', body: [62, 38], legs: [34, 20], foot: 'paw', neck: [12, 22, -0.4], head: [24, 21], snout: ['#b07a52', 12, 9], nose: 1, ears: 'round', tail: 'short' },
    panda: { c: '#ffffff', body: [60, 37], legs: [32, 20], legC: '#2b2d42', foot: 'paw', neck: [12, 22, -0.4], head: [24, 21], snout: ['#ffffff', 11, 8], nose: 1, ears: 'round', earC: '#2b2d42', eyePatch: 1, tail: 'short' },
    pig: { c: '#f7a1b5', body: [58, 34], legs: [24, 14], hoof: 1, hoofC: '#c97b8e', neck: [10, 20, -0.2], head: [22, 20], snout: ['#f48aa4', 8, 11, 'disc'], ears: 'small', tail: 'curly' },
    sheep: { c: '#ffffff', wool: 1, body: [58, 34], legs: [32, 10], legC: '#3a3a3a', hoof: 1, neck: [12, 16, -0.5], head: [16, 18], headC: '#3a3a3a', ears: 'side', earC: '#3a3a3a', tail: 'short' },
    goat: { c: '#f1ece2', body: [56, 28], legs: [40, 11], hoof: 1, neck: [22, 15, -0.9], head: [18, 13, 0.6], snout: ['#d8cfc0', 10, 8], ears: 'side', horns: 'goat', beard: 1, tail: 'short' },
    deer: { c: '#b5793f', belly: '#f2dcc0', body: [58, 26], legs: [56, 10], hoof: 1, neck: [34, 15, -1.0], head: [19, 13, 0.5], snout: ['#8b5a2b', 9, 8], nose: 1, ears: 'pointy', horns: 'antlers', tail: 'short' },
    camel: { c: '#d2a56d', body: [66, 30], legs: [66, 12], hoof: 1, neck: [52, 14, -0.6], neckCurve: 1, head: [22, 12, 0.3], snout: ['#c08e55', 10, 8], ears: 'small', hump: 1, tail: 'tuft' },
    giraffe: { c: '#f2c14e', spots: '#b5651d', body: [58, 28], legs: [72, 11], hoof: 1, neck: [92, 14, -1.25], head: [19, 11, 0.6], snout: ['#e0a93a', 9, 8], ears: 'pointy', horns: 'ossicones', mane: '#b5651d', tail: 'tuft' },
    elephant: { c: '#9aa5b1', body: [74, 46], legs: [44, 24], foot: 'paw', footC: '#c7ced6', neck: [8, 30, -0.3], head: [30, 28], ears: 'big', trunk: 1, tusk: 1, tail: 'thin' },
    mouse: { c: '#9e9e9e', belly: '#d6d6d6', body: [34, 17], legs: [12, 6], foot: 'paw', footC: '#f4a7b9', neck: [6, 10, -0.3], head: [15, 11, 0.2], snout: ['#9e9e9e', 9, 6], nose: 1, noseC: '#f48aa4', ears: 'mouse', whiskers: 1, tail: 'thinlong' },
    rabbit: { c: '#e8e2d8', body: [38, 24], legs: [16, 12], foot: 'paw', neck: [8, 12, -0.6], head: [16, 14], nose: 1, noseC: '#f48aa4', ears: 'bunny', tail: 'puff' },
    dino: { c: '#6ab04c', spots: '#4a8a33', body: [64, 30], legs: [42, 18], foot: 'paw', neck: [50, 15, -0.8], head: [18, 12, 0.4], ears: null, tail: 'dino', plates: '#e17055' },
    dragon: { c: '#c0392b', belly: '#f6c667', body: [60, 28], legs: [40, 16], foot: 'claw', neck: [40, 14, -0.9], head: [22, 13, 0.4], snout: ['#c0392b', 12, 8], ears: null, horns: 'goat', tail: 'dino', plates: '#f6c667', wings: '#8e2a20' }
  };
  function quad(p, label) {
    const [rx, ry] = p.body, [ll, lw] = p.legs, c = p.c, dk = shade(c, -0.18), legC = p.legC || c, out = [];
    const hipY = ry * 0.45, fx = rx * 0.62, bx = -rx * 0.6;
    const legOf = (x, far, name) => ({
      name, at: [x, hipY], far, swing: 'leg', phase: name,
      strokes: limb(ll, lw, far ? shade(legC, -0.22) : legC, p.footC || (p.hoof ? (p.hoofC || '#3b2f2f') : null), p.hoof ? 'hoof' : (p.foot || 'paw'))
    });
    out.push(legOf(fx - 8, true, 'legFL'), legOf(bx + 8, true, 'legBL'));
    // tail (behind the body)
    const tc = p.tailC || c, tail = [];
    const tx = -rx * 0.92, ty = -ry * 0.35;
    switch (p.tail) {
      case 'tuft': tail.push(line([[0, 0], [-10, 14], [-12, 34]], tc === '#ffffff' ? '#e9e9e9' : tc, 4), fill(ell(-12, 38, 6, 8, 10), p.spots || '#3b2f2f', { w: 2 })); break;
      case 'hair': tail.push(fill([[0, -3], [-22, 8], [-30, 40], [-18, 46], [-12, 20], [2, 6]], tc)); break;
      case 'bushy': tail.push(fill([[0, -4], [-30, -14], [-54, -4], [-40, 10], [-14, 8]], tc)); if (p.tailTip) tail.push(fill([[-40, -11], [-54, -4], [-42, 8], [-36, 0]], p.tailTip, { w: 2 })); break;
      case 'up': tail.push(line([[0, 0], [-14, -14], [-16, -36]], tc, 7)); break;
      case 'long': tail.push(line([[0, 0], [-22, 6], [-40, -6], [-50, -22]], tc, 8)); break;
      case 'curly': tail.push(line([[0, 0], [-8, -6], [-14, 0], [-10, 6], [-16, 10]], tc, 3)); break;
      case 'thin': tail.push(line([[0, 0], [-6, 20], [-8, 34]], tc, 4)); break;
      case 'thinlong': tail.push(line([[0, 0], [-20, 6], [-40, -2], [-56, -14]], '#f4a7b9', 3)); break;
      case 'puff': tail.push(fill(ell(-4, 0, 9, 9, 12), '#ffffff')); break;
      case 'dino': tail.push(fill([[4, -ry * 0.5], [-40, -ry * 0.1], [-80, ry * 0.25], [-40, ry * 0.45], [4, ry * 0.55]], c)); break;
      default: tail.push(fill(ell(-3, 0, 7, 6, 10), tc));
    }
    out.push({ name: 'tail', at: [tx, ty], far: true, swing: 'tail', strokes: tail });
    // body
    const body = [];
    if (p.wings) out.push({ name: 'wing', at: [-rx * 0.1, -ry * 0.7], far: true, swing: 'wing', strokes: [fill([[0, 0], [-30, -60], [-10, -50], [10, -70], [24, -40], [30, -8]], p.wings)] });
    if (p.wool) body.push(fill(fluffy(0, 0, rx, ry, 11), c));
    else body.push(fill(p.hump ? [...ell(0, 0, rx, ry, 24).filter(q => q[1] > -ry * 0.55 || Math.abs(q[0]) > rx * 0.5), [-rx * 0.4, -ry * 0.9], [-rx * 0.15, -ry * 1.7], [rx * 0.15, -ry * 1.6], [rx * 0.35, -ry * 0.9]].sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0])) : ell(0, 0, rx, ry, 24), c));
    if (p.belly) body.push(fill(ell(rx * 0.05, ry * 0.5, rx * 0.7, ry * 0.42, 18), p.belly, { w: 0 }));
    if (p.spots) for (const [sx, sy, k] of [[-0.45, -0.25, 0.3], [0.15, -0.45, 0.24], [0.35, 0.15, 0.22], [-0.1, 0.25, 0.2], [-0.62, 0.3, 0.16]]) body.push(fill(ell(rx * sx, ry * sy, rx * k, ry * k * 1.3, 12, sx), p.spots, { w: 0 }));
    if (p.stripes) for (let i = -3; i <= 3; i++) body.push(line([[rx * i * 0.2, -ry * 0.95], [rx * i * 0.2 + 6, -ry * 0.3], [rx * i * 0.2 - 2, ry * 0.15]], p.stripes, 5));
    if (p.udder) body.push(fill(ell(-rx * 0.25, ry * 0.95, 13, 9, 12), p.udder));
    if (p.plates) for (let i = 0; i < 5; i++) body.push(fill([[-rx * 0.6 + i * rx * 0.28, -ry * 0.8], [-rx * 0.52 + i * rx * 0.28, -ry * 1.45], [-rx * 0.42 + i * rx * 0.28, -ry * 0.85]], p.plates, { smooth: false, w: 2 }));
    out.push({ name: 'body', body: true, strokes: body });
    out.push(legOf(fx, false, 'legFR'), legOf(bx, false, 'legBR'));
    // head with neck, origin at the neck base
    const [nl, nw, na] = p.neck, hx = Math.cos(na) * nl, hy = Math.sin(na) * nl, [hrx, hry, hrot = 0] = p.head, hc = p.headC || c, head = [];
    const px = -Math.sin(na) * nw / 2, py = Math.cos(na) * nw / 2;
    head.push(fill(p.neckCurve ? [[-px, -py], [hx * 0.3 - px, hy * 0.9 - py], [hx - px * 0.6, hy - py * 0.6], [hx + px * 0.6, hy + py * 0.6], [hx * 0.5 + px, hy * 0.8 + py], [px, py]] : [[-px, -py], [hx - px * 0.8, hy - py * 0.8], [hx + px * 0.8, hy + py * 0.8], [px, py]], p.wool ? '#3a3a3a' : c, { smooth: !!p.neckCurve }));
    if (p.mane && !p.maneRound) head.push(fill([[-px * 1.1, -py * 1.1 - 2], [hx - px * 1.1, hy - py * 1.1 - 4], [hx - px * 0.4, hy - py * 0.4], [-px * 0.2, -py * 0.2]], p.mane, { w: 2 }));
    if (p.maneRound) head.push(fill(fluffy(hx - 2, hy, hrx * 1.55, hry * 1.5, 10), p.mane));
    const earC = p.earC || shade(hc, -0.12);
    const earsBack = { side: [fill(ell(hx - hrx * 0.4, hy - hry * 0.6, 11, 6, 10, -0.5), earC)], floppy: [fill([[hx - hrx * 0.5, hy - hry * 0.7], [hx - hrx * 1.1, hy + hry * 0.2], [hx - hrx * 0.7, hy + hry * 0.9], [hx - hrx * 0.1, hy - hry * 0.3]], earC)], big: [fill(ell(hx - hrx * 0.7, hy + hry * 0.1, hrx * 0.75, hry * 1.0, 16), shade(c, -0.08))] }[p.ears] || [];
    head.push(...earsBack);
    if (p.horns === 'cow') head.push(line([[hx - hrx * 0.2, hy - hry * 0.8], [hx - hrx * 0.5, hy - hry * 1.5], [hx - hrx * 0.1, hy - hry * 1.9]], '#f5ecd7', 6));
    if (p.horns === 'goat') head.push(line([[hx - hrx * 0.1, hy - hry * 0.8], [hx - hrx * 0.7, hy - hry * 1.8], [hx - hrx * 1.4, hy - hry * 1.5]], '#8d7b68', 6));
    if (p.horns === 'antlers') head.push(line([[hx - hrx * 0.2, hy - hry * 0.8], [hx - hrx * 0.6, hy - hry * 2.4], [hx - hrx * 1.2, hy - hry * 3]], '#7a5230', 4), line([[hx - hrx * 0.45, hy - hry * 1.8], [hx + hrx * 0.1, hy - hry * 2.6]], '#7a5230', 4), line([[hx - hrx * 0.6, hy - hry * 2.4], [hx - hrx * 0.2, hy - hry * 3.2]], '#7a5230', 4));
    if (p.horns === 'ossicones') head.push(line([[hx - hrx * 0.3, hy - hry * 0.7], [hx - hrx * 0.4, hy - hry * 1.7]], '#b5651d', 4), dot(hx - hrx * 0.4, hy - hry * 1.8, 3.5, '#7a3e12'));
    head.push(fill(ell(hx, hy, hrx, hry, 20, hrot), hc));
    if (p.eyePatch) head.push(fill(ell(hx + hrx * 0.25, hy - hry * 0.15, 6, 8, 10, 0.4), '#2b2d42', { w: 0 }));
    const front = { pointy: [fill([[hx - hrx * 0.55, hy - hry * 0.55], [hx - hrx * 0.45, hy - hry * 1.6], [hx - hrx * 0.05, hy - hry * 0.85]], earC, { smooth: false })],
      long: [fill(ell(hx - hrx * 0.4, hy - hry * 1.5, 5, 14, 10, -0.3), earC)], round: [fill(ell(hx - hrx * 0.45, hy - hry * 0.85, 7, 7, 10), earC)],
      small: [fill([[hx - hrx * 0.5, hy - hry * 0.6], [hx - hrx * 0.55, hy - hry * 1.3], [hx - hrx * 0.05, hy - hry * 0.8]], shade(c, -0.15), { smooth: false })],
      mouse: [fill(ell(hx - hrx * 0.35, hy - hry * 0.95, 9, 9, 12), '#c7c7c7'), fill(ell(hx - hrx * 0.35, hy - hry * 0.95, 5, 5, 10), '#f4a7b9', { w: 0 })],
      bunny: [fill(ell(hx - hrx * 0.45, hy - hry * 2.0, 5, 17, 12, -0.2), c), fill(ell(hx - hrx * 0.1, hy - hry * 2.1, 5, 17, 12, 0.15), c)] }[p.ears] || [];
    head.push(...front);
    if (p.snout) {
      const [sc, srx, sry, kind] = p.snout, sx = hx + hrx * Math.cos(hrot) * 0.85, sy = hy + hrx * Math.sin(hrot) * 0.85 + hry * 0.15;
      head.push(fill(ell(sx, sy, srx, sry, 14, kind === 'disc' ? 0 : hrot), sc));
      if (kind === 'disc') head.push(dot(sx - 2, sy - 3, 2), dot(sx - 2, sy + 3, 2));
      else head.push(dot(sx + srx * 0.55, sy - sry * 0.2, p.nose ? 3.5 : 2, p.noseC || LINE));
    } else if (p.nose) head.push(dot(hx + hrx * 0.95, hy + 1, 3, p.noseC || LINE));
    if (p.trunk) head.push(fill([[hx + hrx * 0.6, hy - 2], [hx + hrx * 1.2, hy + hry * 0.6], [hx + hrx * 1.1, hy + hry * 1.7], [hx + hrx * 1.35, hy + hry * 1.9], [hx + hrx * 1.45, hy + hry * 1.5], [hx + hrx * 1.0, hy + hry * 0.2], [hx + hrx * 0.7, hy + hry * 0.4]], c));
    if (p.tusk) head.push(line([[hx + hrx * 0.7, hy + hry * 0.55], [hx + hrx * 1.05, hy + hry * 0.85]], '#fffaf0', 5));
    if (p.beard) head.push(fill([[hx + hrx * 0.5, hy + hry * 0.6], [hx + hrx * 0.7, hy + hry * 1.8], [hx + hrx * 0.9, hy + hry * 0.6]], '#d8cfc0', { w: 2 }));
    if (p.whiskers) { const wx = hx + hrx * 0.9, wy = hy + hry * 0.3; head.push(line([[wx, wy], [wx + 16, wy - 4]], LINE, 1.5, false), line([[wx, wy + 2], [wx + 16, wy + 5]], LINE, 1.5, false)); }
    head.push(fill(ell(hx + hrx * 0.3, hy - hry * 0.2, 3.6, 3.6, 10), p.eyePatch ? '#ffffff' : LINE, { w: 0 }), dot(hx + hrx * 0.34, hy - hry * 0.26, 1.2, '#ffffff'));
    out.push({ name: 'head', at: [rx * 0.72, -ry * 0.35], swing: 'head', strokes: head });
    return { parts: out, feet: hipY + ll + (p.hoof ? 6 : 3), label };
  }

  // ---- birds ----
  const BIRD = {
    chicken: { c: '#ffffff', body: [30, 24], head: 13, beak: '#f5a623', comb: '#e74c3c', wattle: 1, legs: 26, tail: 'fan', tailC: '#e9e9e9' },
    duck: { c: '#ffffff', body: [32, 20], head: 13, headC: '#2e8b57', beak: '#f5a623', bill: 1, legs: 14, foot: '#f5a623', tail: 'short' },
    owl: { c: '#8b6b4a', belly: '#d9c3a0', body: [24, 30], head: 18, beak: '#f5a623', bigEyes: 1, tufts: 1, legs: 12, upright: 1, tail: 'short' },
    penguin: { c: '#2b2d42', belly: '#ffffff', body: [22, 34], head: 15, beak: '#f5a623', legs: 6, foot: '#f5a623', upright: 1, tail: 'short' },
    eagle: { c: '#6b4226', body: [32, 18], head: 12, headC: '#ffffff', beak: '#f5c518', hook: 1, legs: 18, tail: 'fan', tailC: '#ffffff' },
    parrot: { c: '#2ecc71', body: [26, 18], head: 13, headC: '#e74c3c', beak: '#f1c40f', hook: 1, legs: 14, tail: 'long', tailC: '#3498db', wingC: '#3498db' },
    dove: { c: '#e9ecef', body: [28, 17], head: 11, beak: '#e3a6a6', legs: 14, foot: '#e57373', tail: 'fan' },
    swan: { c: '#ffffff', body: [36, 18], head: 10, beak: '#f39c12', longNeck: 1, legs: 0, tail: 'short' },
    bird: { c: '#4dabf7', body: [26, 18], head: 12, beak: '#f5a623', legs: 16, tail: 'fan' }
  };
  function bird(p, label) {
    const [rx, ry] = p.body, c = p.c, out = [], legC = p.foot || '#e8a33d';
    if (p.legs) for (const [x, far] of [[-5, true], [6, false]]) out.push({ name: far ? 'legL' : 'legR', far, at: [x, ry * 0.8], swing: 'leg', phase: far ? 'legFL' : 'legFR', strokes: [line([[0, 0], [0, p.legs]], far ? shade(legC, -0.2) : legC, 4, false), line([[0, p.legs], [9, p.legs + 2]], legC, 4, false), line([[0, p.legs], [-6, p.legs + 2]], legC, 3, false)] });
    const tail = p.tail === 'fan' ? [fill([[0, 0], [-26, -18], [-30, -4], [-28, 10], [0, 8]], p.tailC || shade(c, -0.1))] : p.tail === 'long' ? [fill([[0, -2], [-46, 14], [-50, 20], [0, 8]], p.tailC || c)] : [fill([[0, -2], [-14, -6], [-10, 6], [0, 6]], p.tailC || c)];
    out.push({ name: 'tail', far: true, at: [-rx * 0.85, p.upright ? ry * 0.6 : -2], swing: 'tail', strokes: tail });
    const body = [fill(ell(0, 0, rx, ry, 22, p.upright ? 0 : -0.15), c)];
    if (p.belly) body.push(fill(ell(rx * 0.25, ry * 0.15, rx * 0.6, ry * 0.75, 16), p.belly, { w: 0 }));
    out.push({ name: 'body', body: true, strokes: body });
    const hx = p.upright ? rx * 0.1 : rx * 0.85, hy = p.upright ? -ry - p.head * 0.6 : -ry * 0.9, hc = p.headC || c, head = [];
    if (p.longNeck) head.push(line([[0, 0], [10, -30], [2, -50], [8, -62]], c, 10));
    const [ox, oy] = p.longNeck ? [8, -66] : [0, 0];
    head.push(fill(ell(ox, oy, p.head, p.head * 0.92, 16), hc));
    if (p.comb) head.push(fill([[ox - 6, oy - p.head * 0.8], [ox - 2, oy - p.head * 1.5], [ox + 2, oy - p.head * 1.0], [ox + 6, oy - p.head * 1.5], [ox + 8, oy - p.head * 0.8]], p.comb, { w: 2 }));
    if (p.tufts) head.push(fill([[ox - p.head * 0.8, oy - p.head * 0.5], [ox - p.head * 0.9, oy - p.head * 1.4], [ox - p.head * 0.3, oy - p.head * 0.8]], c, { smooth: false }), fill([[ox + p.head * 0.3, oy - p.head * 0.8], [ox + p.head * 0.9, oy - p.head * 1.4], [ox + p.head * 0.8, oy - p.head * 0.5]], c, { smooth: false }));
    const bx = ox + p.head * 0.85;
    head.push(p.bill ? fill(ell(bx + 6, oy + 3, 10, 4.5, 12), p.beak) : fill(p.hook ? [[bx - 2, oy - 4], [bx + 12, oy - 1], [bx + 10, oy + 6], [bx - 2, oy + 4]] : [[bx - 2, oy - 4], [bx + 12, oy + 1], [bx - 2, oy + 5]], p.beak, { smooth: false, w: 2 }));
    if (p.wattle) head.push(fill(ell(bx, oy + 9, 3.5, 6, 10), p.comb));
    if (p.bigEyes) for (const ex of [-0.38, 0.38]) head.push(fill(ell(ox + p.head * ex, oy - 2, 6, 6, 12), '#ffffff', { w: 2 }), dot(ox + p.head * ex + 1, oy - 2, 3));
    else head.push(dot(ox + p.head * 0.35, oy - p.head * 0.2, 2.6));
    out.push({ name: 'head', at: [hx, hy], swing: 'head', strokes: head });
    out.push({ name: 'wing', at: [-rx * 0.15, -ry * 0.35], swing: 'wing', strokes: [fill([[rx * 0.35, 0], [-rx * 0.15, -ry * 0.35], [-rx * 0.85, ry * 0.15], [-rx * 0.2, ry * 0.55]], p.wingC || shade(c, -0.12))] });
    return { parts: out, feet: ry * 0.8 + (p.legs || -ry * 0.2) + 2, label, flier: true };
  }

  // ---- fish and sea animals ----
  const FISH = {
    fish: { c: '#ff922b', body: [36, 20], fin: '#f76707', stripes: '#ffffff' },
    goldfish: { c: '#ffa94d', body: [30, 20], fin: '#ff8787' },
    shark: { c: '#8d99ae', belly: '#e9ecef', body: [64, 18], fin: '#6c7a8f', dorsal: 1, teeth: 1 },
    dolphin: { c: '#5c7cfa', belly: '#dbe4ff', body: [56, 16], fin: '#4263eb', dorsal: 1, beak: 1 },
    whale: { c: '#4c6ef5', belly: '#dbe4ff', body: [80, 34], fin: '#364fc7', spout: 1 }
  };
  function fish(p, label) {
    const [rx, ry] = p.body, out = [];
    out.push({ name: 'tail', far: true, at: [-rx * 0.9, 0], swing: 'fin', strokes: [fill([[4, 0], [-ry * 1.1, -ry * 1.0], [-ry * 0.7, 0], [-ry * 1.1, ry * 1.0]], p.fin, { smooth: false })] });
    const body = [fill(ell(0, 0, rx, ry, 24), p.c)];
    if (p.belly) body.push(fill(ell(rx * 0.1, ry * 0.45, rx * 0.75, ry * 0.45, 16), p.belly, { w: 0 }));
    if (p.stripes) for (const x of [-0.3, 0.15]) body.push(line([[rx * x, -ry * 0.85], [rx * x + 3, ry * 0.85]], p.stripes, 5));
    if (p.dorsal) body.push(fill([[-rx * 0.15, -ry * 0.9], [rx * 0.05, -ry * 2.0], [rx * 0.3, -ry * 0.85]], p.fin, { smooth: false }));
    body.push(fill(ell(rx * 0.55, -ry * 0.2, 4, 4, 10), '#ffffff', { w: 2 }), dot(rx * 0.57, -ry * 0.2, 2.2));
    if (p.teeth) body.push(line([[rx * 0.62, ry * 0.35], [rx * 0.7, ry * 0.5], [rx * 0.78, ry * 0.32], [rx * 0.86, ry * 0.45]], '#ffffff', 2, false));
    else body.push(line([[rx * 0.82, ry * 0.25], [rx * 0.92, ry * 0.2]], '#2b2d42', 2, false));
    if (p.beak) body.push(fill(ell(rx * 1.0, ry * 0.15, rx * 0.2, ry * 0.25, 10), p.c));
    if (p.spout) body.push(line([[rx * 0.3, -ry], [rx * 0.3, -ry - 20], [rx * 0.2, -ry - 30]], '#74c0fc', 3), line([[rx * 0.3, -ry - 20], [rx * 0.42, -ry - 30]], '#74c0fc', 3));
    out.push({ name: 'body', body: true, strokes: body });
    out.push({ name: 'fin', at: [rx * 0.05, ry * 0.2], swing: 'fin', strokes: [fill([[0, 0], [-14, 12], [8, 4]], p.fin, { smooth: false, w: 2 })] });
    return { parts: out, feet: ry + 4, label, swimmer: true };
  }

  // ---- other figures ----
  function other(kind, label) {
    const parts = [];
    switch (kind) {
      case 'snake': {
        const c = '#51cf66', pts = []; for (let i = 0; i <= 14; i++) pts.push([-70 + i * 10, Math.sin(i * 0.9) * 10]);
        parts.push({ name: 'body', body: true, strokes: [line(pts, '#2b2d42', 17), line(pts, c, 12), fill(ell(76, -2, 13, 9, 14), c), dot(80, -5, 2.3), line([[88, 0], [98, 1], [102, -3]], '#e03131', 2, false), line([[98, 1], [102, 4]], '#e03131', 2, false)] });
        return { parts, feet: 12, label };
      }
      case 'turtle': {
        parts.push({ name: 'legFL', far: true, at: [18, 10], swing: 'leg', phase: 'legFL', strokes: [fill(ell(0, 8, 7, 10, 10), '#8fbc5a')] }, { name: 'legBL', far: true, at: [-18, 10], swing: 'leg', phase: 'legBL', strokes: [fill(ell(0, 8, 7, 10, 10), '#8fbc5a')] });
        parts.push({ name: 'body', body: true, strokes: [fill([...ell(0, 0, 38, 26, 24).filter(q => q[1] <= 2), [38, 4], [-38, 4]], '#3c8d40'), line([[-18, -20], [-10, -6], [10, -6], [18, -20]], '#2b6e2f', 3, false), line([[-10, -6], [-14, 4]], '#2b6e2f', 3, false), line([[10, -6], [14, 4]], '#2b6e2f', 3, false)] });
        parts.push({ name: 'head', at: [36, -4], swing: 'head', strokes: [fill(ell(12, 0, 13, 10, 14), '#8fbc5a'), dot(17, -3, 2.3)] });
        parts.push({ name: 'legFR', at: [24, 10], swing: 'leg', phase: 'legFR', strokes: [fill(ell(0, 8, 7, 10, 10), '#8fbc5a')] }, { name: 'legBR', at: [-24, 10], swing: 'leg', phase: 'legBR', strokes: [fill(ell(0, 8, 7, 10, 10), '#8fbc5a')] });
        return { parts, feet: 26, label };
      }
      case 'frog': {
        parts.push({ name: 'legBL', far: true, at: [-14, 8], swing: 'leg', phase: 'legBL', strokes: [fill([[0, 0], [-22, 14], [-4, 18], [6, 8]], '#2f9e44')] });
        parts.push({ name: 'body', body: true, strokes: [fill(ell(0, 0, 28, 20, 20), '#40c057'), fill(ell(6, 8, 18, 10, 14), '#b2f2bb', { w: 0 }), fill(ell(8, -20, 8, 8, 12), '#40c057'), fill(ell(-8, -20, 8, 8, 12), '#40c057'), dot(10, -21, 3.2), dot(-6, -21, 3.2), line([[-6, 2], [4, 6], [14, 2]], '#2b2d42', 2)] });
        parts.push({ name: 'legBR', at: [-6, 12], swing: 'leg', phase: 'legBR', strokes: [fill([[0, 0], [-20, 10], [-2, 14], [8, 4]], '#40c057')] }, { name: 'legFR', at: [16, 14], swing: 'leg', phase: 'legFR', strokes: [fill([[0, 0], [-2, 10], [6, 10], [4, 0]], '#40c057')] });
        return { parts, feet: 26, label };
      }
      case 'butterfly': case 'bee': case 'ladybug': {
        const bee = kind === 'bee', lady = kind === 'ladybug';
        const wc = bee ? '#e7f5ff' : lady ? '#e03131' : '#cc5de8';
        if (!lady) parts.push({ name: 'wing', far: true, at: [0, -4], swing: 'wing', strokes: [fill(bee ? ell(-4, -14, 10, 14, 12, -0.3) : [[0, 0], [-30, -34], [-8, -40], [6, -10]], shade(wc, -0.15), { w: 2 })] });
        const body = bee ? [fill(ell(0, 0, 22, 15, 18), '#fcc419'), line([[-6, -14], [-6, 14]], '#2b2d42', 5, false), line([[6, -14], [6, 14]], '#2b2d42', 5, false), dot(16, -4, 2.2)] :
          lady ? [fill(ell(-4, 0, 22, 16, 18), '#e03131'), line([[-4, -16], [-4, 16]], '#2b2d42', 2, false), dot(-12, -6, 3.5), dot(4, 6, 3.5), dot(-12, 7, 3), fill(ell(18, 2, 9, 9, 12), '#2b2d42')] :
          [fill(ell(0, 0, 18, 5, 12), '#2b2d42'), line([[16, -2], [24, -14]], '#2b2d42', 2), line([[16, -2], [28, -10]], '#2b2d42', 2)];
        parts.push({ name: 'body', body: true, strokes: body });
        if (!lady) parts.push({ name: 'wing2', at: [0, -4], swing: 'wing', strokes: [fill(bee ? ell(4, -16, 10, 14, 12, 0.3) : [[0, 0], [-26, -30], [4, -44], [12, -8]], wc, { w: 2 }), ...(bee ? [] : [fill([[0, 2], [-20, 24], [-2, 22], [6, 6]], wc, { w: 2 })])] });
        return { parts, feet: 16, label, flier: true };
      }
      case 'house': {
        parts.push({ name: 'body', body: true, strokes: [fill([[-60, -10], [60, -10], [60, 60], [-60, 60]], '#f8f0e3', { smooth: false }), fill([[-72, -8], [0, -66], [72, -8]], '#c0392b', { smooth: false }), fill([[-14, 18], [14, 18], [14, 60], [-14, 60]], '#8d5a3b', { smooth: false }), dot(8, 40, 2.5, '#f1c40f'),
          fill([[-48, 6], [-26, 6], [-26, 28], [-48, 28]], '#a5d8ff', { smooth: false }), fill([[26, 6], [48, 6], [48, 28], [26, 28]], '#a5d8ff', { smooth: false }), fill([[30, -58], [44, -58], [44, -30], [30, -42]], '#7f8c8d', { smooth: false })] });
        return { parts, feet: 60, label, still: true };
      }
      case 'rocket': {
        parts.push({ name: 'flame', far: true, at: [-46, 0], swing: 'fin', strokes: [fill([[0, -10], [-30, 0], [0, 10]], '#ff922b', { smooth: false }), fill([[0, -5], [-16, 0], [0, 5]], '#ffd43b', { smooth: false, w: 0 })] });
        parts.push({ name: 'body', body: true, strokes: [fill([[-46, -16], [20, -16], [54, 0], [20, 16], [-46, 16]], '#e9ecef'), fill([[-40, -16], [-56, -34], [-20, -16]], '#e03131', { smooth: false }), fill([[-40, 16], [-56, 34], [-20, 16]], '#e03131', { smooth: false }), fill(ell(8, 0, 9, 9, 14), '#74c0fc'), fill([[30, -12], [54, 0], [30, 12]], '#e03131')] });
        return { parts, feet: 34, label, flier: true };
      }
      case 'boat': {
        parts.push({ name: 'body', body: true, strokes: [fill([[-60, 0], [60, 0], [44, 26], [-44, 26]], '#8d5a3b', { smooth: false }), line([[0, 0], [0, -76]], '#5c3d2e', 4, false), fill([[4, -72], [44, -8], [4, -8]], '#ffffff', { smooth: false }), fill([[-4, -60], [-36, -8], [-4, -8]], '#ffe8cc', { smooth: false })] });
        return { parts, feet: 26, label, swimmer: true };
      }
      case 'plane': {
        parts.push({ name: 'wingL', far: true, at: [0, 0], swing: null, strokes: [fill([[10, -4], [-14, -46], [-26, -46], [-12, -4]], '#adb5bd', { smooth: false })] });
        parts.push({ name: 'body', body: true, strokes: [fill([[-62, -6], [40, -12], [64, 0], [40, 12], [-62, 6]], '#f1f3f5'), fill([[-62, -6], [-72, -32], [-54, -32], [-44, -8]], '#e03131', { smooth: false }), ...[-20, -6, 8, 22].map(x => fill(ell(x, -3, 4, 4, 8), '#74c0fc', { w: 1.5 }))] });
        parts.push({ name: 'wingR', at: [0, 0], swing: null, strokes: [fill([[10, 4], [-16, 46], [-28, 46], [-12, 4]], '#ced4da', { smooth: false })] });
        return { parts, feet: 46, label, flier: true };
      }
      case 'flower': {
        const st = [line([[0, 0], [2, 40], [0, 80]], '#2f9e44', 5), fill(ell(12, 50, 12, 5, 10, -0.5), '#51cf66', { w: 2 })];
        parts.push({ name: 'body', body: true, strokes: st });
        const petals = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; petals.push(fill(ell(Math.cos(a) * 14, Math.sin(a) * 14, 11, 7, 12, a), '#ff6b9e', { w: 2 })); }
        parts.push({ name: 'head', at: [0, 0], swing: 'head', strokes: [...petals, fill(ell(0, 0, 9, 9, 12), '#fcc419')] });
        return { parts, feet: 80, label, still: true };
      }
      case 'apple': {
        parts.push({ name: 'body', body: true, strokes: [fill([[0, -22], [18, -28], [32, -10], [28, 16], [10, 30], [0, 26], [-10, 30], [-28, 16], [-32, -10], [-18, -28]], '#e03131'), line([[0, -22], [2, -36]], '#5c3d2e', 4, false), fill(ell(12, -34, 9, 4, 10, -0.4), '#51cf66', { w: 2 }), fill(ell(-14, -10, 5, 8, 10, 0.3), '#ff8787', { w: 0 })] });
        return { parts, feet: 30, label, still: true };
      }
      case 'mushroom': {
        parts.push({ name: 'body', body: true, strokes: [fill([[-12, 0], [12, 0], [14, 40], [-14, 40]], '#f8f0e3'), fill([...ell(0, 0, 42, 32, 24).filter(q => q[1] <= 0), [42, 2], [-42, 2]], '#e03131'), dot(-16, -14, 6, '#ffffff'), dot(10, -22, 5, '#ffffff'), dot(24, -8, 4, '#ffffff')] });
        return { parts, feet: 40, label, still: true };
      }
      case 'balloon': {
        parts.push({ name: 'body', body: true, strokes: [line([[0, 34], [-4, 60], [4, 84]], '#868e96', 2), fill([[0, -36], [26, -24], [30, 4], [12, 30], [0, 34], [-12, 30], [-30, 4], [-26, -24]], '#f03e3e'), fill([[-4, 34], [4, 34], [0, 40]], '#f03e3e', { smooth: false, w: 2 }), fill(ell(-12, -16, 5, 9, 10, 0.4), '#ff8787', { w: 0 })] });
        return { parts, feet: 84, label, flier: true };
      }
      case 'snowman': {
        parts.push({ name: 'body', body: true, strokes: [fill(ell(0, 30, 36, 32, 20), '#ffffff'), fill(ell(0, -18, 26, 24, 20), '#ffffff'), dot(0, 20, 3), dot(0, 34, 3), line([[22, -10], [50, -24]], '#8d5a3b', 3, false), line([[-22, -10], [-50, -24]], '#8d5a3b', 3, false)] });
        parts.push({ name: 'head', at: [0, -40], swing: 'head', strokes: [fill(ell(0, -12, 19, 18, 18), '#ffffff'), dot(-6, -16, 2.5), dot(6, -16, 2.5), fill([[0, -10], [16, -7], [0, -5]], '#f76707', { smooth: false, w: 1.5 }), fill([[-16, -28], [16, -28], [12, -52], [-12, -52]], '#2b2d42', { smooth: false }), line([[-22, -28], [22, -28]], '#2b2d42', 4, false)] });
        return { parts, feet: 62, label, still: true };
      }
      case 'ghost': {
        parts.push({ name: 'body', body: true, strokes: [fill([[-30, 40], [-30, -10], [-20, -36], [0, -44], [20, -36], [30, -10], [30, 40], [20, 32], [10, 40], [0, 32], [-10, 40], [-20, 32]], '#f8f9fa'), fill(ell(-10, -14, 5, 8, 10), '#2b2d42', { w: 0 }), fill(ell(10, -14, 5, 8, 10), '#2b2d42', { w: 0 }), fill(ell(0, 6, 6, 8, 10), '#2b2d42', { w: 0 })] });
        return { parts, feet: 40, label, flier: true };
      }
      case 'robot': {
        parts.push({ name: 'legBL', far: true, at: [-12, 30], swing: 'leg', phase: 'legFL', strokes: [fill([[-6, 0], [6, 0], [6, 34], [-6, 34]], '#868e96', { smooth: false })] });
        parts.push({ name: 'body', body: true, strokes: [fill([[-26, -24], [26, -24], [26, 30], [-26, 30]], '#adb5bd', { smooth: false }), fill([[-14, -10], [14, -10], [14, 10], [-14, 10]], '#4dabf7', { smooth: false }), dot(-8, 20, 3, '#f03e3e'), dot(0, 20, 3, '#fcc419'), dot(8, 20, 3, '#51cf66')] });
        parts.push({ name: 'legBR', at: [12, 30], swing: 'leg', phase: 'legFR', strokes: [fill([[-6, 0], [6, 0], [6, 34], [-6, 34]], '#adb5bd', { smooth: false })] });
        parts.push({ name: 'head', at: [0, -24], swing: 'head', strokes: [fill([[-18, -30], [18, -30], [18, 0], [-18, 0]], '#ced4da', { smooth: false }), fill(ell(-7, -16, 4, 4, 10), '#74c0fc', { w: 2 }), fill(ell(7, -16, 4, 4, 10), '#74c0fc', { w: 2 }), line([[0, -30], [0, -42]], '#868e96', 3, false), dot(0, -44, 4, '#f03e3e')] });
        return { parts, feet: 64, label };
      }
    }
    return null;
  }

  // names and emoji -> figure
  const BY_EMOJI = {
    '🐄': 'cow', '🐮': 'cow', '🐂': 'cow', '🐃': 'cow', '🐎': 'horse', '🐴': 'horse', '🏇': 'horse', '🦄': 'horse', '🫏': 'donkey', '🦓': 'zebra',
    '🐕': 'dog', '🐶': 'dog', '🐩': 'dog', '🦮': 'dog', '🐕‍🦺': 'dog', '🐺': 'wolf', '🦊': 'fox', '🐈': 'cat', '🐱': 'cat', '🐈‍⬛': 'cat',
    '🦁': 'lion', '🐅': 'tiger', '🐯': 'tiger', '🐆': 'tiger', '🐻': 'bear', '🐻‍❄️': 'bear', '🐼': 'panda', '🐖': 'pig', '🐷': 'pig', '🐗': 'pig', '🐽': 'pig',
    '🐑': 'sheep', '🐏': 'sheep', '🐐': 'goat', '🦌': 'deer', '🫎': 'deer', '🐪': 'camel', '🐫': 'camel', '🦒': 'giraffe', '🐘': 'elephant', '🦣': 'elephant',
    '🐁': 'mouse', '🐭': 'mouse', '🐀': 'mouse', '🐹': 'mouse', '🐇': 'rabbit', '🐰': 'rabbit', '🦖': 'dino', '🦕': 'dino', '🐉': 'dragon', '🐲': 'dragon',
    '🐔': 'chicken', '🐓': 'chicken', '🐤': 'chicken', '🐥': 'chicken', '🐣': 'chicken', '🦆': 'duck', '🦉': 'owl', '🐧': 'penguin', '🦅': 'eagle', '🦜': 'parrot',
    '🕊️': 'dove', '🕊': 'dove', '🦢': 'swan', '🐦': 'bird', '🐦‍⬛': 'bird', '🐟': 'fish', '🐠': 'goldfish', '🐡': 'fish', '🦈': 'shark', '🐬': 'dolphin', '🐋': 'whale', '🐳': 'whale',
    '🐍': 'snake', '🐢': 'turtle', '🐸': 'frog', '🦋': 'butterfly', '🐝': 'bee', '🪲': 'ladybug', '🐞': 'ladybug', '🏠': 'house', '🏡': 'house', '🚀': 'rocket',
    '⛵': 'boat', '🚤': 'boat', '🛶': 'boat', '🛥️': 'boat', '✈️': 'plane', '✈': 'plane', '🛩️': 'plane', '🌸': 'flower', '🌼': 'flower', '🌻': 'flower', '🌷': 'flower', '🌹': 'flower', '🌺': 'flower',
    '🍎': 'apple', '🍏': 'apple', '🍄': 'mushroom', '🎈': 'balloon', '⛄': 'snowman', '☃️': 'snowman', '👻': 'ghost', '🤖': 'robot'
  };
  const BY_NAME = { cow: 'cow', krowa: 'cow', vache: 'cow', kuh: 'cow', byk: 'cow', horse: 'horse', kon: 'horse', cheval: 'horse', pferd: 'horse', dog: 'dog', pies: 'dog', chien: 'dog', hund: 'dog', cat: 'cat', kot: 'cat', chat: 'cat', katze: 'cat', pig: 'pig', swinia: 'pig', cochon: 'pig', schwein: 'pig', sheep: 'sheep', owca: 'sheep', mouton: 'sheep', schaf: 'sheep' };
  const OTHER = ['snake', 'turtle', 'frog', 'butterfly', 'bee', 'ladybug', 'house', 'rocket', 'boat', 'plane', 'flower', 'apple', 'mushroom', 'balloon', 'snowman', 'ghost', 'robot'];
  function keyFor(name, emoji) {
    if (emoji && BY_EMOJI[emoji]) return BY_EMOJI[emoji];
    const n = String(name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');
    if (BY_NAME[n]) return BY_NAME[n];
    if (QUAD[n] || BIRD[n] || FISH[n] || OTHER.includes(n)) return n;
    return null;
  }
  function spec(key, label) {
    if (QUAD[key]) return quad(QUAD[key], label);
    if (BIRD[key]) return bird(BIRD[key], label);
    if (FISH[key]) return fish(FISH[key], label);
    return other(key, label);
  }
  const PART_NAMES = { body: 'body', head: 'head', tail: 'tail', legFL: 'leg', legBL: 'leg', legFR: 'leg', legBR: 'leg', legL: 'leg', legR: 'leg', wing: 'wing', wing2: 'wing', fin: 'fin', flame: 'flame', wingL: 'wing', wingR: 'wing' };
  // turn a 'thing' object into a figure: the object becomes the body, the parts are returned (far ones first)
  function rig(o, makeObj, partLabel) {
    const key = keyFor(o.name, o.emoji); if (!key) return null;
    const sp = spec(key, o.name); if (!sp) return null;
    const k = Math.max(0.3, (o.w || 110) / 110);
    const scaleSt = st => ({ ...st, pts: st.pts.map(([x, y]) => [r1(x * k), r1(y * k)]), w: r1(st.w * Math.min(1, Math.max(0.6, k))) });
    const before = [], after = [];
    let bodySeen = false;
    for (const p of sp.parts) {
      if (p.body) { o.kind = 'sketch'; o.strokes = p.strokes.map(scaleSt); o.fig = key; o.emoji = null; o.color = p.strokes[0]?.fill || o.color; bodySeen = true; continue; }
      const c = makeObj();
      c.kind = 'sketch'; c.strokes = p.strokes.map(scaleSt); c.parent = o.id; c.figPart = p.name; c.swing = p.swing || null; c.phase = p.phase || null;
      c.name = `${o.name}: ${partLabel(PART_NAMES[p.name] || p.name)}`; c.color = p.strokes[0]?.fill || p.strokes[0]?.color || '#888';
      c.base = { x: r1((p.at?.[0] || 0) * k), y: r1((p.at?.[1] || 0) * k), rot: 0, sx: 1, sy: 1, op: 1 }; c.z = o.z;
      (p.far || !bodySeen ? before : after).push(c);
    }
    o.figFeet = sp.feet * k; o.figKind = sp.flier ? 'fly' : sp.swimmer ? 'swim' : sp.still ? 'still' : 'walk';
    return { before, after, key };
  }
  // parts move by themselves: legs step while the body travels, wings flap, tails and fins wag
  function animate(body, parts, len, fps, O) {
    const moving = f => { const a = O.stateAt(body, Math.max(0, f - 1)), b = O.stateAt(body, Math.min(len, f + 1)); return Math.hypot(b.x - a.x, b.y - a.y) > 0.6; };
    // gentler body wiggle for animals on legs: the legs show the steps now
    if (body.tracks?.rot && body.figKind === 'walk') body.tracks.rot.forEach(q => { q.v = r1(body.base.rot + (q.v - body.base.rot) * 0.35); });
    const step = Math.max(2, Math.round(fps * 0.3));
    for (const c of parts) {
      if (!c.swing) continue;
      c.tracks = c.tracks || {};
      const ks = [];
      for (let f = 0, n = 0; f <= len; f += step, n++) {
        const mv = moving(f);
        let v = 0;
        if (c.swing === 'leg') { const ph = c.phase === 'legFL' || c.phase === 'legBR' ? 1 : -1; v = mv ? (n % 2 ? 24 : -24) * ph : 0; }
        else if (c.swing === 'tail') v = (n % 2 ? 1 : -1) * (mv ? 14 : 8);
        else if (c.swing === 'head') v = mv ? (n % 2 ? 4 : -3) : (n % 4 === 0 ? 3 : 0);
        else if (c.swing === 'wing') v = body.figKind === 'fly' || mv ? (n % 2 ? -38 : 14) : (n % 6 === 0 ? -10 : 0);
        else if (c.swing === 'fin') v = (n % 2 ? 1 : -1) * (mv ? 18 : 10);
        ks.push({ f, v, e: 'smooth' });
      }
      c.tracks.rot = ks;
    }
  }
  window.AnimFigures = { rig, animate, keyFor, has: (name, emoji) => !!keyFor(name, emoji), list: () => [...Object.keys(QUAD), ...Object.keys(BIRD), ...Object.keys(FISH), 'snake', 'turtle', 'frog', 'butterfly', 'bee', 'ladybug', 'house', 'rocket', 'boat', 'plane', 'flower', 'apple', 'mushroom', 'balloon', 'snowman', 'ghost', 'robot'] };
})();
