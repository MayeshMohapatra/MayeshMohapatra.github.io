/* Research figures.
 * Each figure is a set of steps. `p` is a continuous step position (0 … n-1) that eases toward the
 * selected step; draw functions render the state at `p`. Figures autoplay once when first scrolled
 * into view, then rest. One shared rAF loop runs only while a visible figure is moving.
 * With prefers-reduced-motion: no tweening, no autoplay, no ambient motion; figures open on their last step.
 */
(function () {
  'use strict';

  var TAU = Math.PI * 2;
  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduce = reduceMQ.matches;

  function clamp(x, a, b) { if (a === undefined) { a = 0; b = 1; } return x < a ? a : x > b ? b : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function seg(p, i) { return ease(clamp(p - i)); }
  function near(p, i) { return clamp(1 - Math.abs(p - i)); }
  function rng(seed) { return function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
  function gauss(r) { var u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * r()); }

  /* ───── colours from CSS ───── */
  var C = {};
  function parse(s) {
    s = s.trim().replace('#', '');
    if (s.length === 3) s = s.split('').map(function (c) { return c + c; }).join('');
    var n = parseInt(s, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function readColors() {
    var cs = getComputedStyle(document.documentElement);
    ['ink', 'ink-2', 'ink-3', 'rule', 'accent', 'paper', 'paper-2'].forEach(function (k) {
      C[k.replace('-', '')] = parse(cs.getPropertyValue('--' + k));
    });
  }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a === undefined ? 1 : a) + ')'; }
  function mix(a, b, t) { return [Math.round(lerp(a[0], b[0], t)), Math.round(lerp(a[1], b[1], t)), Math.round(lerp(a[2], b[2], t))]; }

  function mono(ctx, size, weight) { ctx.font = (weight || 400) + ' ' + size + 'px "IBM Plex Mono", ui-monospace, Menlo, monospace'; }
  function fs(w) { return clamp(w / 40, 9.5, 12); }

  function arrow(ctx, x1, y1, x2, y2, col, head) {
    ctx.strokeStyle = col; ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    var a = Math.atan2(y2 - y1, x2 - x1), h = head || 6;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - h * Math.cos(a - 0.4), y2 - h * Math.sin(a - 0.4));
    ctx.lineTo(x2 - h * Math.cos(a + 0.4), y2 - h * Math.sin(a + 0.4));
    ctx.closePath(); ctx.fill();
  }
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  /* ═════════════ Fig 1 · agent: read → hypothesize → test → reflect → literature ═════════════ */
  var agents = {
    ambient: true,
    init: function () {
      var r = rng(7), pal = [0, 0.3, 0.55, 0.8], rows = [];
      for (var i = 0; i < 9; i++) rows.push({ hue: pal[Math.floor(r() * pal.length)], v: [r(), r(), r()] });
      return { rows: rows };
    },
    draw: function (ctx, w, h, p, t, S) {
      var f = fs(w), lw = Math.max(1, w / 420);
      var a1 = seg(p, 0), a2 = seg(p, 1), a3 = seg(p, 2), a4 = seg(p, 3);
      ctx.lineWidth = lw;

      // dataset table
      var tx = w * 0.04, ty = h * 0.22, tw = w * 0.27, nR = S.rows.length, rh = h * 0.66 / nR;
      mono(ctx, f); ctx.fillStyle = rgba(C.ink3); ctx.textAlign = 'left';
      ctx.fillText('dataset', tx, ty - f * 0.8);
      var scanA = near(p, 0) * (1 - a1 * 0.6), scanRow = reduce ? -1 : Math.floor((t * 2.2) % nR);
      var testA = near(p, 2);
      S.rows.forEach(function (rw, i) {
        var y = ty + i * rh;
        if (i === scanRow && scanA > 0) { ctx.fillStyle = rgba(C.accent, 0.16 * scanA); ctx.fillRect(tx - 3, y, tw + 6, rh); }
        if (testA > 0 && i % 2 === 0) { ctx.fillStyle = rgba(C.accent, 0.08 * testA); ctx.fillRect(tx - 3, y, tw + 6, rh); }
        ctx.strokeStyle = rgba(C.rule); ctx.beginPath(); ctx.moveTo(tx, y + rh); ctx.lineTo(tx + tw, y + rh); ctx.stroke();
        var s = rh * 0.62;
        ctx.fillStyle = rgba(mix(C.accent, C.ink3, rw.hue), 0.85); ctx.fillRect(tx, y + (rh - s) / 2, s, s);
        var bx = tx + s + w * 0.015, bw = tx + tw - bx;
        rw.v.forEach(function (v, k) {
          ctx.fillStyle = rgba(C.ink3, 0.7);
          ctx.fillRect(bx + k * bw / 3, y + rh * 0.42, (bw / 3 - 4) * (0.25 + 0.75 * v), Math.max(2, rh * 0.16));
        });
      });
      ctx.strokeStyle = rgba(C.ink3); ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + tw, ty); ctx.stroke();

      // agent
      var ax = w * 0.545, ay = h * 0.11, R = Math.min(w, h) * 0.05;
      var act = Math.max(near(p, 0), near(p, 1), near(p, 3));
      rrect(ctx, ax - R, ay - R * 0.85, R * 2, R * 1.7, R * 0.45);
      ctx.fillStyle = rgba(C.paper); ctx.fill();
      ctx.lineWidth = lw * (1 + act); ctx.strokeStyle = rgba(mix(C.ink3, C.accent, act)); ctx.stroke();
      var foci = [[tx + tw / 2, ty + h * 0.33], [w * 0.55, h * 0.5], [tx + tw / 2, ty + h * 0.33], [w * 0.55, h * 0.5], [w * 0.85, h * 0.5]];
      var fi = clamp(Math.floor(p), 0, 3), ff = ease(clamp(p - fi));
      var fx = lerp(foci[fi][0], foci[fi + 1][0], ff) - ax, fy = lerp(foci[fi][1], foci[fi + 1][1], ff) - ay, fl = Math.hypot(fx, fy) || 1;
      ctx.fillStyle = rgba(C.ink);
      [-1, 1].forEach(function (sg) {
        ctx.beginPath(); ctx.arc(ax + sg * R * 0.42 + fx / fl * R * 0.16, ay - R * 0.05 + fy / fl * R * 0.16, R * 0.13, 0, TAU); ctx.fill();
      });
      mono(ctx, f); ctx.textAlign = 'left'; ctx.fillStyle = rgba(C.ink3);
      ctx.fillText('LLM agent', ax + R + 8, ay + f * 0.35);
      if (scanA > 0 && scanRow >= 0) {
        ctx.setLineDash([3, 4]); ctx.strokeStyle = rgba(C.accent, 0.75 * scanA); ctx.lineWidth = lw;
        ctx.beginPath(); ctx.moveTo(ax - R, ay + R * 0.3); ctx.lineTo(tx + tw + 4, ty + scanRow * rh + rh / 2); ctx.stroke();
        ctx.setLineDash([]);
      }
      // reflection loop around the agent
      var rA = near(p, 3);
      if (rA > 0) {
        var rot = reduce ? 0 : t * 1.6, rr0 = R * 1.55;
        ctx.strokeStyle = rgba(C.accent, rA); ctx.lineWidth = lw * 1.4;
        ctx.beginPath(); ctx.arc(ax, ay, rr0, rot, rot + TAU * 0.72); ctx.stroke();
        var ea = rot + TAU * 0.72, ex = ax + Math.cos(ea) * rr0, ey = ay + Math.sin(ea) * rr0;
        arrow(ctx, ex - Math.cos(ea + P2) * 2, ey - Math.sin(ea + P2) * 2, ex + Math.cos(ea + P2) * 2, ey + Math.sin(ea + P2) * 2, rgba(C.accent, rA), 6);
        mono(ctx, f); ctx.textAlign = 'right'; ctx.fillStyle = rgba(C.accent, rA);
        ctx.fillText('reflect', ax - rr0 - 6, ay + f * 0.35);
      }

      // hypothesis cards
      var cx0 = w * 0.41, cw = w * 0.27, ch = h * 0.15, cys = [h * 0.33, h * 0.53, h * 0.73];
      var verdict = [1, 0, 1], slope = [0.72, 0.02, 0.42];
      var toCards = near(p, 1);
      if (toCards > 0) arrow(ctx, ax, ay + R * 0.95, ax, cys[0] - ch / 2 - 5, rgba(C.accent, toCards), 6);
      for (var k = 0; k < 3; k++) {
        var app = clamp(a1 * 3 - k * 0.9);
        if (app <= 0) continue;
        var y = cys[k] - ch / 2, dead = k === 1 ? a3 : 0, refined = k !== 1 ? a3 : 0, lit = k !== 1 ? a4 : 0;
        var base = app * (1 - dead * 0.65);
        ctx.globalAlpha = base;
        rrect(ctx, cx0, y, cw, ch, 4); ctx.fillStyle = rgba(C.paper); ctx.fill();
        ctx.lineWidth = lw * (1 + Math.max(refined * 0.6, lit)); ctx.strokeStyle = rgba(mix(C.ink3, C.accent, Math.max(refined * 0.7, lit))); ctx.stroke();
        mono(ctx, f, 500); ctx.textAlign = 'left'; ctx.fillStyle = rgba(C.ink);
        ctx.fillText('H' + (k + 1) + (refined > 0.5 ? '′' : ''), cx0 + 8, y + f * 1.45);
        ctx.fillStyle = rgba(C.ink3, 0.6);
        var lh = Math.max(2, h * 0.008);
        ctx.fillRect(cx0 + 8, y + ch * 0.5, cw * 0.36 * (refined > 0.5 ? 1.1 : 1), lh);
        if (a2 <= 0) ctx.fillRect(cx0 + 8, y + ch * 0.7, cw * 0.26, lh);
        if (a2 > 0) {
          var px0 = cx0 + cw * 0.56, py0 = y + ch * 0.16, pw = cw * 0.36, ph = ch * 0.66;
          ctx.globalAlpha = base * a2;
          ctx.strokeStyle = rgba(C.ink3); ctx.lineWidth = lw;
          ctx.beginPath(); ctx.moveTo(px0, py0); ctx.lineTo(px0, py0 + ph); ctx.lineTo(px0 + pw, py0 + ph); ctx.stroke();
          var r2 = rng(30 + k);
          ctx.fillStyle = rgba(C.ink2);
          for (var d = 0; d < 9; d++) {
            var xx = r2(), yy = clamp(0.2 + slope[k] * xx + (r2() - 0.5) * 0.35, 0.03, 0.97);
            ctx.beginPath(); ctx.arc(px0 + 3 + xx * (pw - 6), py0 + ph - 3 - yy * (ph - 6), Math.max(1.2, w / 330), 0, TAU); ctx.fill();
          }
          ctx.strokeStyle = rgba(verdict[k] ? C.accent : C.ink3); ctx.lineWidth = lw * 1.5;
          ctx.beginPath(); ctx.moveTo(px0 + 3, py0 + ph - 3 - 0.2 * (ph - 6));
          ctx.lineTo(px0 + 3 + (pw - 6) * a2, py0 + ph - 3 - (0.2 + slope[k] * a2) * (ph - 6)); ctx.stroke();
          mono(ctx, f * 0.9); ctx.textAlign = 'left'; ctx.fillStyle = rgba(verdict[k] ? C.accent : C.ink3);
          ctx.fillText(verdict[k] ? 'holds' : 'fails', cx0 + 8, y + ch - f * 0.55);
        }
        if (dead > 0) {
          ctx.globalAlpha = app; ctx.strokeStyle = rgba(C.accent); ctx.lineWidth = lw * 1.4;
          ctx.beginPath(); ctx.moveTo(cx0 - 4, cys[k]); ctx.lineTo(cx0 - 4 + (cw + 8) * dead, cys[k]); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      // tests run against the data
      if (testA > 0 && a1 > 0) {
        ctx.setLineDash([3, 4]); ctx.strokeStyle = rgba(C.accent, 0.6 * testA); ctx.lineWidth = lw;
        cys.forEach(function (cy) { ctx.beginPath(); ctx.moveTo(cx0 - 4, cy); ctx.lineTo(tx + tw + 6, cy); ctx.stroke(); });
        ctx.setLineDash([]);
      }

      // literature
      var lx = w * 0.77, pw2 = w * 0.17, ph2 = h * 0.15, litA = 0.3 + 0.7 * Math.max(a4, near(p, 4));
      mono(ctx, f); ctx.textAlign = 'left'; ctx.fillStyle = rgba(C.ink3);
      ctx.fillText('literature', lx, cys[0] - ch / 2 - f * 0.8);
      for (var j = 0; j < 3; j++) {
        var py = cys[j] - ph2 / 2, hit = j !== 1 ? a4 : 0, fold = ph2 * 0.24;
        ctx.globalAlpha = litA;
        ctx.beginPath(); ctx.moveTo(lx, py); ctx.lineTo(lx + pw2 - fold, py); ctx.lineTo(lx + pw2, py + fold);
        ctx.lineTo(lx + pw2, py + ph2); ctx.lineTo(lx, py + ph2); ctx.closePath();
        ctx.fillStyle = rgba(C.paper); ctx.fill();
        ctx.lineWidth = lw * (1 + hit * 0.8); ctx.strokeStyle = rgba(mix(C.ink3, C.accent, hit)); ctx.stroke();
        ctx.fillStyle = rgba(C.ink3, 0.6);
        for (var q = 0; q < 4; q++) ctx.fillRect(lx + 6, py + ph2 * (0.28 + q * 0.17), (pw2 - 14) * (q === 3 ? 0.5 : 0.82), Math.max(1.5, h * 0.006));
        ctx.globalAlpha = 1;
      }
      if (a4 > 0) {
        [0, 2].forEach(function (k) {
          var x1 = cx0 + cw + 4, x2 = lx - 5, yk = cys[k];
          ctx.strokeStyle = rgba(C.accent); ctx.lineWidth = lw * 1.4;
          ctx.beginPath(); ctx.moveTo(x1, yk); ctx.lineTo(lerp(x1, x2, a4), yk); ctx.stroke();
        });
        var ck = clamp((a4 - 0.6) / 0.4);
        if (ck > 0) {
          ctx.strokeStyle = rgba(C.accent, ck); ctx.lineWidth = lw * 2; ctx.lineCap = 'round';
          [0, 2].forEach(function (k) {
            var bx = lx + pw2 * 0.62, by = cys[k] + ph2 * 0.18, u = ph2 * 0.22;
            ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + u * 0.4, by + u * 0.4); ctx.lineTo(bx + u * 1.1, by - u * 0.5); ctx.stroke();
          });
          ctx.lineCap = 'butt';
        }
      }
    }
  };

  /* ═════════════ Fig 2 · MRI slices → one stacked scan → 3D surface ═════════════ */
  var heart = {
    ambient: true,
    init: function () { return {}; },
    draw: function (ctx, w, h, p, t, S) {
      var a = seg(p, 0), b = seg(p, 1);
      var lw = Math.max(1, w / 420), f = fs(w);
      var cx = w * 0.5, top = h * 0.19, H = h * 0.64, R = Math.min(w * 0.19, h * 0.26), k = 0.34;
      var rot = reduce ? 0.6 : 0.6 + t * 0.22;
      var beat = 0;
      if (!reduce && b > 0) {
        var ph = (t % 1.15) / 1.15;
        beat = Math.exp(-Math.pow((ph - 0.12) / 0.07, 2)) + 0.45 * Math.exp(-Math.pow((ph - 0.32) / 0.08, 2));
      }
      var squeeze = 1 - 0.06 * beat * b;
      var Z0 = 0.04, M = 40;
      var slices = [0.1, 0.26, 0.42, 0.58, 0.74, 0.88];

      function pt(z, th, ox) {
        var prof = Math.sqrt(Math.max(0, 1 - Math.pow(z, 2.2)));
        var r = R * prof * (1 + 0.09 * Math.cos(th - rot)) * squeeze;
        return [cx + (ox || 0) + r * Math.cos(th) + z * z * R * 0.18, top + z * H * (1 - 0.03 * beat * b) + r * Math.sin(th) * k];
      }
      function ring(z, colFront, colBack, width, ox) {
        ctx.lineWidth = width;
        for (var j = 0; j < M; j++) {
          var t0 = j / M * TAU, t1 = (j + 1) / M * TAU;
          var front = Math.sin((t0 + t1) / 2) > 0;
          if (!colBack && !front) continue;
          ctx.strokeStyle = front ? colFront : colBack;
          var p0 = pt(z, t0, ox), p1 = pt(z, t1, ox);
          ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
        }
      }
      function ringPath(z, ox, scale) {
        ctx.beginPath();
        var c = pt(z, 0, ox), mx = 0, my = 0, pts = [];
        for (var j = 0; j < M; j++) { var q = pt(z, j / M * TAU, ox); pts.push(q); mx += q[0]; my += q[1]; }
        mx /= M; my /= M;
        pts.forEach(function (q, i) {
          var x = mx + (q[0] - mx) * scale, y = my + (q[1] - my) * scale;
          if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        });
        ctx.closePath();
        return c;
      }

      // 1) MRI slices: each plane slides in from the left or right, then they line up into one stack
      var planeFade = 1 - b * 0.8, spread = Math.max(0, Math.min(w * 0.2, w * 0.48 - R * 1.96));
      slices.forEach(function (z, i) {
        var side = i % 2 ? 1 : -1;
        var ox = side * spread * (1 - ease(clamp((a - i * 0.07) / 0.65)));
        var y = top + z * H, ex = R * 1.5, ey = R * k * 1.35, sk = R * 0.28;
        ctx.globalAlpha = planeFade;
        ctx.beginPath();
        ctx.moveTo(cx + ox - ex + sk, y - ey); ctx.lineTo(cx + ox + ex + sk, y - ey);
        ctx.lineTo(cx + ox + ex - sk, y + ey); ctx.lineTo(cx + ox - ex - sk, y + ey); ctx.closePath();
        ctx.fillStyle = rgba(C.ink, 0.05 * (1 - b)); ctx.fill();
        ctx.strokeStyle = rgba(C.ink3, 0.55 - 0.35 * a); ctx.lineWidth = lw; ctx.stroke();
        // blood pool inside the myocardial contour, as it shows on a short-axis slice
        if (b < 1) {
          ringPath(z, ox, 0.72); ctx.fillStyle = rgba(C.ink3, 0.22 * (1 - b)); ctx.fill();
        }
        ctx.globalAlpha = 1;
        if (b < 1) ring(z, rgba(C.accent, 1 - b * 0.4), rgba(C.accent, 0.45 * (1 - b)), lw * 1.6, ox);
      });

      // 2) one scan: implicit field fills the space between stacked slices
      if (a > 0.6 && b < 1) {
        var fa = clamp((a - 0.6) / 0.4) * (1 - b);
        for (var i = 0; i <= 22; i++) {
          var z = Z0 + (0.97 - Z0) * i / 22;
          ring(z, rgba(C.ink2, 0.45 * fa), rgba(C.ink3, 0.15 * fa), lw * 0.8);
        }
        ctx.lineWidth = lw * 0.8;
        for (var m = 0; m < 16; m++) {
          var th = m / 16 * TAU, front = Math.sin(th) > 0;
          ctx.strokeStyle = rgba(front ? C.ink2 : C.ink3, (front ? 0.4 : 0.12) * fa);
          ctx.beginPath();
          for (var s = 0; s <= 24; s++) {
            var q = pt(Z0 + (0.995 - Z0) * s / 24, th);
            if (s) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]);
          }
          ctx.stroke();
        }
      }

      // 3) reconstructed 3D surface
      if (b > 0) {
        var quads = [], NR = 22;
        for (var ii = 0; ii < NR; ii++) {
          var z0 = Z0 + (0.995 - Z0) * ii / NR, z1 = Z0 + (0.995 - Z0) * (ii + 1) / NR;
          for (var jj = 0; jj < M; jj++) {
            var a0 = jj / M * TAU, a1 = (jj + 1) / M * TAU, am = (a0 + a1) / 2;
            quads.push({ d: Math.sin(am), th: am, z: z0, q: [pt(z0, a0), pt(z0, a1), pt(z1, a1), pt(z1, a0)] });
          }
        }
        quads.sort(function (u, v) { return u.d - v.d; });
        quads.forEach(function (o) {
          var shade = clamp(0.55 - 0.6 * Math.cos(o.th + 0.4) + 0.15 * Math.sin(o.th) - o.z * 0.25);
          var col = mix(mix(C.accent, [30, 12, 6], 0.62), mix(C.accent, [255, 240, 230], 0.3), shade);
          ctx.fillStyle = ctx.strokeStyle = rgba(col, b);
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.moveTo(o.q[0][0], o.q[0][1]); ctx.lineTo(o.q[1][0], o.q[1][1]);
          ctx.lineTo(o.q[2][0], o.q[2][1]); ctx.lineTo(o.q[3][0], o.q[3][1]); ctx.closePath();
          ctx.fill(); ctx.stroke();
        });
        ringPath(Z0, 0, 1); ctx.fillStyle = rgba(mix(C.accent, [255, 236, 225], 0.35), b); ctx.fill();
        ringPath(Z0, 0, 0.74); ctx.fillStyle = rgba(mix(C.accent, [24, 10, 6], 0.78), b); ctx.fill();
        // the input contours, now lying on the surface
        slices.forEach(function (z) { ring(z, 'rgba(255,240,232,' + (0.45 * b) + ')', null, lw * 1.3); });
      }

      mono(ctx, f); ctx.textAlign = 'left'; ctx.fillStyle = rgba(C.ink3);
      ctx.fillText(p < 0.5 ? 'short-axis MRI slices' : p < 1.5 ? 'stacked scan · implicit field' : 'reconstructed 3D surface', w * 0.04, h * 0.06 + f);
    }
  };

  /* ═════════════ Fig 3 · class-conditional reverse diffusion ═════════════ */
  var BIRDS = [
    { name: 'northern cardinal', body: '#c4232b', belly: '#d6383c', head: '#c62a2f', wing: '#951c22', tail: '#a01d24', beak: '#f0892c', crest: true, mask: '#1a1414' },
    { name: 'blue jay', body: '#5b86c4', belly: '#e8edf1', head: '#6690cc', wing: '#2c5fb0', tail: '#3a69b4', beak: '#262626', crest: true, necklace: true, face: '#eef2f5', bars: '#111111' },
    { name: 'American goldfinch', body: '#f2c41c', belly: '#f6d84c', head: '#f2c41c', wing: '#1d1d1d', tail: '#262626', beak: '#eea36c', cap: true, bars: '#f4f4f4' }
  ];
  function paintBird(o, B) {
    var g = o.createLinearGradient(0, 0, 0, 100);
    g.addColorStop(0, '#bcd6e6'); g.addColorStop(1, '#e8eee0'); o.fillStyle = g; o.fillRect(0, 0, 100, 100);
    [[12, 18, 16, '#9db88a'], [88, 14, 18, '#a9c294'], [86, 94, 20, '#8fae7c'], [6, 92, 14, '#a3bd8f']].forEach(function (c) {
      o.globalAlpha = 0.55; o.fillStyle = c[3]; o.beginPath(); o.arc(c[0], c[1], c[2], 0, TAU); o.fill();
    });
    o.globalAlpha = 1;
    o.strokeStyle = '#6b4a30'; o.lineCap = 'round'; o.lineWidth = 5;
    o.beginPath(); o.moveTo(-2, 82); o.quadraticCurveTo(50, 74, 102, 78); o.stroke();
    o.lineWidth = 2.5; o.beginPath(); o.moveTo(78, 77); o.lineTo(92, 66); o.stroke();
    o.fillStyle = '#5f8f45';
    [[93, 64, 6, 3, -0.6], [20, 78, 6, 3, 0.4]].forEach(function (l) { o.beginPath(); o.ellipse(l[0], l[1], l[2], l[3], l[4], 0, TAU); o.fill(); });
    o.fillStyle = B.tail; o.beginPath(); o.moveTo(34, 62); o.lineTo(14, 86); o.lineTo(22, 89); o.lineTo(42, 68); o.closePath(); o.fill();
    o.fillStyle = B.body; o.beginPath(); o.ellipse(50, 56, 20, 14, -0.55, 0, TAU); o.fill();
    o.fillStyle = B.belly; o.beginPath(); o.ellipse(56, 62, 12, 9, -0.5, 0, TAU); o.fill();
    o.fillStyle = B.wing; o.beginPath(); o.ellipse(44, 54, 15, 7.5, -0.62, 0, TAU); o.fill();
    if (B.bars) { o.strokeStyle = B.bars; o.lineWidth = 1.4; o.beginPath(); o.moveTo(36, 57); o.lineTo(48, 49); o.moveTo(39, 61); o.lineTo(51, 53); o.stroke(); }
    o.fillStyle = B.head; o.beginPath(); o.arc(66, 36, 11, 0, TAU); o.fill();
    if (B.crest) { o.beginPath(); o.moveTo(58, 31); o.lineTo(55, 15); o.lineTo(70, 27); o.closePath(); o.fill(); }
    if (B.face) { o.fillStyle = B.face; o.beginPath(); o.ellipse(70, 40, 6, 5, 0, 0, TAU); o.fill(); }
    if (B.necklace) { o.strokeStyle = '#151515'; o.lineWidth = 1.6; o.beginPath(); o.arc(66, 38, 10, 0.3, 2.2); o.stroke(); }
    if (B.mask) { o.fillStyle = B.mask; o.beginPath(); o.ellipse(73, 38, 5.5, 5, 0.2, 0, TAU); o.fill(); }
    if (B.cap) { o.fillStyle = '#111111'; o.beginPath(); o.ellipse(68, 28, 7, 3.6, 0.2, 0, TAU); o.fill(); }
    o.fillStyle = B.beak; o.beginPath(); o.moveTo(75, 33); o.lineTo(85, 37); o.lineTo(75, 41); o.closePath(); o.fill();
    o.fillStyle = '#0d0d0d'; o.beginPath(); o.arc(69, 34, 1.7, 0, TAU); o.fill();
    o.fillStyle = '#ffffff'; o.beginPath(); o.arc(69.5, 33.5, 0.5, 0, TAU); o.fill();
    o.strokeStyle = '#4a3a30'; o.lineWidth = 1.4; o.beginPath(); o.moveTo(50, 68); o.lineTo(49, 76); o.moveTo(56, 67); o.lineTo(56, 76); o.stroke();
  }
  var diffusion = {
    ambient: false,
    init: function () {
      var R = 64, r = rng(11), eps = new Float32Array(R * R * 3);
      for (var i = 0; i < eps.length; i++) eps[i] = gauss(r);
      var imgs = BIRDS.map(function (B) {
        var c = document.createElement('canvas'); c.width = c.height = R;
        var o = c.getContext('2d'); o.scale(R / 100, R / 100); paintBird(o, B);
        var d = o.getImageData(0, 0, R, R).data, x = new Float32Array(R * R * 3);
        for (var k = 0; k < R * R; k++) { x[k * 3] = d[k * 4] / 127.5 - 1; x[k * 3 + 1] = d[k * 4 + 1] / 127.5 - 1; x[k * 3 + 2] = d[k * 4 + 2] / 127.5 - 1; }
        return x;
      });
      var buf = document.createElement('canvas'); buf.width = buf.height = R;
      var bctx = buf.getContext('2d');
      return { R: R, eps: eps, imgs: imgs, buf: buf, bctx: bctx, id: bctx.createImageData(R, R), cond: 0 };
    },
    draw: function (ctx, w, h, p, t, S) {
      var ts = [1000, 600, 250, 0];
      var i = Math.min(2, Math.floor(p)), tt = lerp(ts[i], ts[i + 1], clamp(p - i));
      var ab = Math.pow(Math.cos(((tt / 1000) + 0.008) / 1.008 * Math.PI / 2), 2);
      var sa = Math.sqrt(ab), sn = Math.sqrt(1 - ab);
      var R = S.R, x0 = S.imgs[S.cond], d = S.id.data;
      for (var k = 0; k < R * R; k++) {
        for (var c = 0; c < 3; c++) d[k * 4 + c] = clamp((sa * x0[k * 3 + c] + sn * S.eps[k * 3 + c] + 1) * 127.5, 0, 255);
        d[k * 4 + 3] = 255;
      }
      S.bctx.putImageData(S.id, 0, 0);
      var G = Math.min(w * 0.56, h * 0.84), gx = w * 0.07, gy = (h - G) / 2;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(S.buf, gx, gy, G, G);
      ctx.imageSmoothingEnabled = true;
      ctx.strokeStyle = rgba(C.rule); ctx.lineWidth = 1; ctx.strokeRect(gx - 0.5, gy - 0.5, G + 1, G + 1);

      var rx = gx + G + w * 0.06, f = fs(w), bw = w - rx - w * 0.05, bh = Math.max(4, h * 0.022);
      mono(ctx, f); ctx.textAlign = 'left'; ctx.fillStyle = rgba(C.ink3);
      ctx.fillText('timestep', rx, gy + f);
      mono(ctx, f * 2.4, 500); ctx.fillStyle = rgba(C.accent);
      ctx.fillText(String(Math.round(tt)), rx, gy + f * 4);
      function bar(label, val, y) {
        mono(ctx, f); ctx.fillStyle = rgba(C.ink3); ctx.fillText(label, rx, y);
        ctx.fillStyle = rgba(C.rule); ctx.fillRect(rx, y + f * 0.6, bw, bh);
        ctx.fillStyle = rgba(C.ink2); ctx.fillRect(rx, y + f * 0.6, bw * val, bh);
      }
      bar('signal √ᾱ', sa, gy + G * 0.42);
      bar('noise √(1−ᾱ)', sn, gy + G * 0.42 + f * 3.4);
      mono(ctx, f); ctx.fillStyle = rgba(C.ink3); ctx.fillText('condition', rx, gy + G * 0.86);
      mono(ctx, f, 500); ctx.fillStyle = rgba(C.ink);
      var nm = BIRDS[S.cond].name, maxw = bw + w * 0.03;
      if (ctx.measureText(nm).width > maxw) { var sp = nm.split(' '); ctx.fillText(sp[0], rx, gy + G * 0.86 + f * 1.5); ctx.fillText(sp.slice(1).join(' '), rx, gy + G * 0.86 + f * 2.8); }
      else ctx.fillText(nm, rx, gy + G * 0.86 + f * 1.5);
    }
  };

  /* ═════════════ Fig 4 · gaussian avatar ═════════════ */
  var P2 = Math.PI / 2;
  var BONES = [
    // name, parent, length, rest angle, novel angle, half-width
    ['spine', null, 0.36, -P2, -P2 + 0.07, 0.16],
    ['neck', 'spine', 0.13, -P2, -P2 + 0.14, 0.045],
    ['shL', 'spine', 0.15, Math.PI, Math.PI + 0.06, 0.05],
    ['uaL', 'shL', 0.27, P2 + 0.2, -2.45, 0.05],
    ['faL', 'uaL', 0.25, P2 + 0.1, -1.95, 0.042],
    ['shR', 'spine', 0.15, 0, 0.06, 0.05],
    ['uaR', 'shR', 0.27, P2 - 0.2, P2 - 0.95, 0.05],
    ['faR', 'uaR', 0.25, P2 - 0.1, -0.25, 0.042],
    ['hipL', null, 0.1, Math.PI, Math.PI, 0.07],
    ['thL', 'hipL', 0.42, P2 + 0.05, P2 + 0.42, 0.07],
    ['shinL', 'thL', 0.4, P2, P2 + 0.06, 0.055],
    ['hipR', null, 0.1, 0, 0, 0.07],
    ['thR', 'hipR', 0.42, P2 - 0.05, P2 - 0.28, 0.07],
    ['shinR', 'thR', 0.4, P2, P2 + 0.4, 0.055]
  ];
  function pose(wt) {
    var J = {}, out = [];
    BONES.forEach(function (b) {
      var s = b[1] ? J[b[1]] : [0, 0], ang = lerp(b[3], b[4], wt);
      var e = [s[0] + Math.cos(ang) * b[2], s[1] + Math.sin(ang) * b[2]];
      J[b[0]] = e;
      out.push({ s: s, e: e, ang: ang, len: b[2], wd: b[5] });
    });
    var nk = out[1];
    out.head = [nk.e[0] + Math.cos(nk.ang) * 0.1, nk.e[1] + Math.sin(nk.ang) * 0.1];
    return out;
  }
  var splat = {
    ambient: true,
    init: function () {
      var r = rng(3), gs = [];
      BONES.forEach(function (b, bi) {
        if (b[0].indexOf('sh') === 0 && b[0].length === 3) return; // shoulders: few
        var n = Math.round(b[2] * (b[0] === 'spine' ? 150 : 80)) + 2;
        for (var i = 0; i < n; i++) {
          gs.push({ bone: bi, u: (i + r()) / n, off: clamp(gauss(r) * 0.5, -1, 1) * b[5] * 0.8, sx: b[2] / n * 2.2 + 0.022, sy: b[5] * (0.5 + 0.4 * r()), shade: r(), jx: gauss(r) * 0.07, jy: gauss(r) * 0.07, rot: (r() - 0.5) * 0.5 });
        }
      });
      for (var j = 0; j < 22; j++) {
        var th = r() * TAU, rr = Math.sqrt(r()) * 0.075;
        gs.push({ head: true, hx: Math.cos(th) * rr, hy: Math.sin(th) * rr * 1.15, sx: 0.035 + r() * 0.02, sy: 0.03 + r() * 0.015, shade: r(), jx: gauss(r) * 0.07, jy: gauss(r) * 0.07, rot: r() * TAU });
      }
      return { gs: gs };
    },
    draw: function (ctx, w, h, p, t, S) {
      var a = seg(p, 0), b = seg(p, 1), d = seg(p, 2);
      var sway = reduce ? 1 : 0.82 + 0.18 * Math.sin(t * 1.3);
      var wt = d * sway;
      var sc = h * 0.44, ox = w * 0.5, oy = h * 0.47;
      var lw = Math.max(1, w / 420);
      function X(q) { return ox + q[0] * sc; }
      function Y(q) { return oy + q[1] * sc; }
      var cur = pose(wt);

      // ghost of rest pose once posed
      if (d > 0) {
        var rest = pose(0);
        ctx.setLineDash([3, 4]); ctx.strokeStyle = rgba(C.ink3, 0.55 * d); ctx.lineWidth = lw;
        rest.forEach(function (bn) { ctx.beginPath(); ctx.moveTo(X(bn.s), Y(bn.s)); ctx.lineTo(X(bn.e), Y(bn.e)); ctx.stroke(); });
        ctx.beginPath(); ctx.arc(X(rest.head), Y(rest.head), 0.085 * sc, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
      }

      // gaussians
      if (a > 0) {
        S.gs.forEach(function (g) {
          var cxg, cyg, ang;
          if (g.head) { cxg = cur.head[0] + g.hx; cyg = cur.head[1] + g.hy; ang = g.rot; }
          else {
            var bn = cur[g.bone], ca = Math.cos(bn.ang), sa = Math.sin(bn.ang);
            cxg = bn.s[0] + ca * g.u * bn.len - sa * g.off;
            cyg = bn.s[1] + sa * g.u * bn.len + ca * g.off;
            ang = bn.ang + g.rot * (1 - b) * 2;
          }
          cxg += g.jx * (1 - b); cyg += g.jy * (1 - b);
          var iso = 0.022;
          var rx = lerp(iso, g.sx, b) * sc * (0.6 + 0.4 * a), ry = lerp(iso, g.sy, b) * sc * (0.6 + 0.4 * a);
          var col = mix(C.ink3, mix(C.accent, C.ink, g.shade * 0.4), b);
          ctx.fillStyle = rgba(col, a * lerp(0.35, 0.42, b));
          ctx.beginPath(); ctx.ellipse(ox + cxg * sc, oy + cyg * sc, Math.max(0.5, rx), Math.max(0.5, ry), ang, 0, TAU); ctx.fill();
        });
      }

      // skeleton
      var skA = 1 - b * 0.82;
      ctx.strokeStyle = rgba(C.ink, skA); ctx.fillStyle = rgba(C.ink, skA); ctx.lineWidth = lw * 1.3;
      cur.forEach(function (bn) { ctx.beginPath(); ctx.moveTo(X(bn.s), Y(bn.s)); ctx.lineTo(X(bn.e), Y(bn.e)); ctx.stroke(); });
      cur.forEach(function (bn) { ctx.beginPath(); ctx.arc(X(bn.e), Y(bn.e), lw * 2, 0, TAU); ctx.fill(); });
      ctx.beginPath(); ctx.arc(X([0, 0]), Y([0, 0]), lw * 2.4, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(X(cur.head), Y(cur.head), 0.085 * sc, 0, TAU); ctx.stroke();

      var f = fs(w);
      mono(ctx, f); ctx.fillStyle = rgba(C.ink3); ctx.textAlign = 'left';
      var n = S.gs.length;
      ctx.fillText(p < 0.5 ? 'SMPL joints' : p < 2.5 ? n + ' gaussians' : 'pose not in training set', w * 0.05, h * 0.08 + f);
      if (d > 0) { ctx.textAlign = 'right'; ctx.fillStyle = rgba(C.ink3, d); ctx.fillText('- - training pose', w * 0.95, h * 0.08 + f); }
    }
  };

  /* ═════════════ Fig 5 · a storm intensifying through the IMD scale ═════════════ */
  var STAGES = ['D', 'DD', 'CS', 'SCS', 'VSCS', 'ESCS', 'SuCS'];
  var KT = ['17–27 kt', '28–33 kt', '34–47 kt', '48–63 kt', '64–89 kt', '90–119 kt', '≥120 kt'];
  var cyclone = {
    ambient: true,
    hold: 1.0,
    init: function () {
      var Nn = 32, grid = [], r = rng(5);
      for (var i = 0; i < Nn * Nn; i++) grid.push(r());
      function vn(x, y) {
        var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
        var g = function (a, b) { return grid[((b % Nn + Nn) % Nn) * Nn + ((a % Nn + Nn) % Nn)]; };
        var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
        return lerp(lerp(g(xi, yi), g(xi + 1, yi), u), lerp(g(xi, yi + 1), g(xi + 1, yi + 1), u), v);
      }
      var S = 200, half = S / 2, noise = new Float32Array(S * S);
      for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) noise[y * S + x] = vn(x / 12, y / 12) * 0.6 + vn(x / 5, y / 5) * 0.4;
      var tex = [];
      for (var lv = 0; lv < 7; lv++) {
        var I = lv / 6, c = document.createElement('canvas');
        c.width = c.height = S;
        var o = c.getContext('2d'), img = o.createImageData(S, S);
        var org = clamp(I * 1.5), k = 3 + 4.5 * I, cdoR = 0.05 + 0.17 * I;
        var e = clamp((I - 0.55) / 0.3), eyeR = 0.02 + 0.025 * I;
        for (y = 0; y < S; y++) {
          for (x = 0; x < S; x++) {
            var dx = (x - half) / half, dy = (y - half) / half, rr = Math.sqrt(dx * dx + dy * dy), ph = Math.atan2(dy, dx);
            var n = noise[y * S + x];
            var blobs = clamp((n - 0.42) * 2.6) * Math.exp(-rr * rr / 0.2);
            var arms = 0.5 + 0.5 * Math.cos(2 * ph + k * Math.log(rr + 0.05) + n * (5 - 3.5 * I));
            var bands = Math.pow(arms, 2.2 - 1.2 * I) * Math.exp(-rr * (3.4 - 1.4 * I)) * (0.3 + 1.0 * I);
            var cdo = Math.exp(-Math.pow(rr / cdoR, 2)) * (0.15 + 0.85 * I);
            var v = (1 - org) * blobs * 0.9 + org * bands + cdo;
            if (e > 0) v = v * (1 - e * Math.exp(-Math.pow(rr / eyeR, 4))) + e * 0.4 * Math.exp(-Math.pow((rr - eyeR * 1.7) / 0.03, 2));
            v *= 0.65 + 0.7 * n;
            v *= clamp((1 - rr) / 0.3);
            v = clamp(v);
            var gr = v * 242, cold = clamp((v - 0.82) / 0.18) * I;
            var q = (y * S + x) * 4;
            img.data[q] = gr - 40 * cold; img.data[q + 1] = gr - 10 * cold; img.data[q + 2] = Math.min(255, gr + 8);
            img.data[q + 3] = Math.round(clamp(v * 1.7) * 255);
          }
        }
        o.putImageData(img, 0, 0);
        tex.push(c);
      }
      return { tex: tex, ang: 0, lastT: null };
    },
    draw: function (ctx, w, h, p, t, S) {
      var I = p / 6, k = Math.min(5, Math.floor(p)), fr = clamp(p - k);
      var px = w * 0.04, py = h * 0.06, pw = w * 0.66, ph = h * 0.88;
      var lw = Math.max(1, w / 420), f = fs(w);
      if (S.lastT === null) S.lastT = t;
      if (!reduce) S.ang -= (t - S.lastT) * (0.05 + 0.3 * I);
      S.lastT = t;
      function track(Iv) { return [px + pw * (0.66 - 0.18 * Iv), py + ph * (0.68 - 0.3 * Iv)]; }
      var c0 = track(I), cx = c0[0], cy = c0[1], D = ph * (0.9 + 0.5 * I);

      ctx.save();
      ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip();
      ctx.fillStyle = '#111316'; ctx.fillRect(px, py, pw, ph);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(S.ang);
      ctx.drawImage(S.tex[k], -D / 2, -D / 2, D, D);
      if (fr > 0) { ctx.globalAlpha = fr; ctx.drawImage(S.tex[k + 1], -D / 2, -D / 2, D, D); ctx.globalAlpha = 1; }
      ctx.restore();
      // graticule
      ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1;
      mono(ctx, f * 0.85); ctx.fillStyle = 'rgba(255,255,255,0.45)';
      for (var i = 1; i < 4; i++) {
        var gx = px + pw * i / 4, gy = py + ph * i / 4;
        ctx.beginPath(); ctx.moveTo(gx, py); ctx.lineTo(gx, py + ph); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(px, gy); ctx.lineTo(px + pw, gy); ctx.stroke();
        ctx.textAlign = 'left';
        ctx.fillText((84 + 2 * i) + '°E', gx + 3, py + ph - 5);
        ctx.fillText((20 - 2 * i) + '°N', px + 4, gy - 4);
      }
      ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillText('IR 10.8 µm', px + pw - 6, py + f + 2);
      // past track
      ctx.fillStyle = rgba(C.accent, 0.8);
      for (var s = 0; s <= p + 1e-6; s += 0.5) { var q = track(s / 6); ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(1.4, w / 300), 0, TAU); ctx.fill(); }
      // detector box
      var bs = ph * (0.24 + 0.08 * I), x0 = cx - bs / 2, y0 = cy - bs / 2, cl = bs * 0.22;
      ctx.strokeStyle = rgba(C.accent); ctx.lineWidth = lw * 1.6;
      [[x0, y0, 1, 1], [x0 + bs, y0, -1, 1], [x0, y0 + bs, 1, -1], [x0 + bs, y0 + bs, -1, -1]].forEach(function (c) {
        ctx.beginPath(); ctx.moveTo(c[0] + cl * c[2], c[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(c[0], c[1] + cl * c[3]); ctx.stroke();
      });
      ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(cx - 6, cy); ctx.lineTo(cx + 6, cy); ctx.moveTo(cx, cy - 6); ctx.lineTo(cx, cy + 6); ctx.stroke();
      var cur = Math.round(p);
      var lon = 84 + 8 * (cx - px) / pw, lat = 20 - 8 * (cy - py) / ph;
      var l1 = STAGES[cur] + ' · ' + KT[cur], l2 = lat.toFixed(1) + '°N ' + lon.toFixed(1) + '°E';
      mono(ctx, f, 500); ctx.textAlign = 'left';
      var tw = Math.max(ctx.measureText(l1).width, ctx.measureText(l2).width), lx = x0 + bs + 6, ly = y0 + f;
      if (lx + tw > px + pw - 4) lx = x0 - tw - 8;
      ctx.fillStyle = 'rgba(17,19,22,0.75)'; ctx.fillRect(lx - 4, ly - f * 1.05, tw + 8, f * 2.75);
      ctx.fillStyle = rgba(C.accent); ctx.fillText(l1, lx, ly);
      mono(ctx, f * 0.9); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillText(l2, lx, ly + f * 1.35);
      ctx.restore();

      // intensity ladder
      var lx2 = px + pw + w * 0.04, top = py + f * 2.6, rowH = (ph - f * 2.6) / STAGES.length, sq = Math.min(rowH * 0.5, 12);
      mono(ctx, f); ctx.textAlign = 'left'; ctx.fillStyle = rgba(C.ink3);
      ctx.fillText('IMD class', lx2, py + f);
      for (var r2 = 0; r2 < STAGES.length; r2++) {
        var idx = STAGES.length - 1 - r2, y = top + r2 * rowH + rowH / 2;
        var on = clamp(p + 1 - idx), isCur = idx === cur;
        ctx.strokeStyle = rgba(C.ink3); ctx.lineWidth = lw; ctx.strokeRect(lx2, y - sq / 2, sq, sq);
        if (on > 0) { ctx.fillStyle = rgba(C.accent, on * (isCur ? 1 : 0.4)); ctx.fillRect(lx2, y - sq / 2, sq, sq); }
        mono(ctx, f, isCur ? 500 : 400); ctx.fillStyle = rgba(isCur ? C.ink : C.ink3);
        ctx.fillText(STAGES[idx], lx2 + sq + 8, y + f * 0.35);
      }
    }
  };

  var DEFS = { agents: agents, heart: heart, diffusion: diffusion, splat: splat, cyclone: cyclone };

  /* ═════════════ hero · the five figures on a loop ═════════════ */
  var MONT = [
    { key: 'agents', n: 5, label: 'Agentic research loop', href: '#r-agents' },
    { key: 'heart', n: 3, label: 'MRI slices to 3D heart', href: '#r-cardiac' },
    { key: 'diffusion', n: 4, label: 'Conditional diffusion', href: '#r-diffusion' },
    { key: 'splat', n: 4, label: 'Gaussian avatar', href: '#r-humans' },
    { key: 'cyclone', n: 7, label: 'Cyclone tracking', href: '#r-cyclone' }
  ];
  var STEP_S = 1.1, END_S = 2.4, FADE_S = 0.4;
  var MDUR = MONT.map(function (m) { return (m.n - 1) * STEP_S + END_S; });
  var MTOTAL = MDUR.reduce(function (a, b) { return a + b; }, 0);
  DEFS.montage = {
    ambient: true,
    init: function () { return { subs: [], idx: -1, cap: null }; },
    draw: function (ctx, w, h, p, t, S) {
      var i = 1, tt = 0, lp;
      if (reduce) { lp = MONT[i].n - 1; }
      else {
        tt = t % MTOTAL; i = 0;
        while (i < MONT.length - 1 && tt > MDUR[i]) { tt -= MDUR[i]; i++; }
        var k = Math.floor(tt / STEP_S);
        lp = Math.min(MONT[i].n - 1, k + ease(clamp((tt - k * STEP_S) / (STEP_S * 0.75))));
      }
      var m = MONT[i];
      if (!S.subs[i]) S.subs[i] = DEFS[m.key].init();
      if (m.key === 'diffusion') S.subs[i].cond = Math.floor(t / MTOTAL) % 3;
      ctx.save();
      DEFS[m.key].draw(ctx, w, h, lp, t, S.subs[i]);
      ctx.restore();
      if (!reduce) {
        var a = Math.min(clamp(tt / FADE_S), clamp((MDUR[i] - tt) / FADE_S));
        if (a < 1) {
          ctx.save(); ctx.globalCompositeOperation = 'destination-out';
          ctx.fillStyle = 'rgba(0,0,0,' + (1 - a) + ')'; ctx.fillRect(0, 0, w, h); ctx.restore();
        }
      }
      if (S.cap && S.idx !== i) {
        S.idx = i;
        var dots = MONT.map(function (_, j) { return '<i' + (j === i ? ' class="on"' : '') + '></i>'; }).join('');
        S.cap.innerHTML = '<a href="' + m.href + '">Fig. ' + (i + 1) + ' · ' + m.label + '</a><span class="hero-dots" aria-hidden="true">' + dots + '</span>';
      }
    }
  };

  /* ═════════════ engine ═════════════ */
  var HOLD = 1.4, SPEED = 1.05;
  var figs = [], running = false, last = 0;

  function Fig(el, def) {
    var self = this;
    this.el = el; this.def = def;
    this.canvas = el.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.buttons = Array.prototype.slice.call(el.querySelectorAll('.fig-steps button'));
    this.desc = el.querySelector('.fig-desc');
    this.n = this.buttons.length;
    this.state = def.init();
    this.t = 0; this.hold = 0; this.auto = false; this.played = false; this.visible = false;
    this.p = this.target = reduce ? this.n - 1 : 0;
    this.buttons.forEach(function (btn, i) {
      btn.addEventListener('click', function () { self.go(i, true); });
    });
    this.hold_s = def.hold || HOLD;
    this.conds = Array.prototype.slice.call(el.querySelectorAll('.fig-conds button'));
    this.conds.forEach(function (btn, i) {
      btn.addEventListener('click', function () {
        self.state.cond = i;
        self.conds.forEach(function (b, j) { b.setAttribute('aria-pressed', j === i ? 'true' : 'false'); });
        if (reduce) self.render(); else self.replay();
      });
    });
    this.select(this.target);
  }
  Fig.prototype.select = function (i) {
    this.target = i;
    this.buttons.forEach(function (b, j) {
      b.setAttribute('aria-pressed', j === i ? 'true' : 'false');
      b.classList.toggle('done', j < i);
    });
    if (this.desc) this.desc.textContent = this.buttons[i].getAttribute('data-desc') || '';
  };
  Fig.prototype.go = function (i, user) {
    if (user) this.auto = false;
    if (user && i === this.target && i === this.n - 1 && !reduce) { this.replay(); return; }
    this.select(i); this.hold = 0;
    if (reduce) { this.p = i; this.render(); }
    wake();
  };
  Fig.prototype.replay = function () { this.p = 0; this.select(0); this.auto = true; this.hold = 0; wake(); };
  Fig.prototype.resize = function () {
    var r = this.canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!r.width) return;
    this.w = r.width; this.h = r.height;
    this.canvas.width = Math.round(r.width * dpr); this.canvas.height = Math.round(r.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.render();
  };
  Fig.prototype.render = function () {
    if (!this.w) return;
    this.ctx.clearRect(0, 0, this.w, this.h);
    this.ctx.save();
    this.def.draw(this.ctx, this.w, this.h, this.p, this.t, this.state);
    this.ctx.restore();
  };
  // advance by dt; return true if more frames are needed
  Fig.prototype.tick = function (dt) {
    var moving = this.p !== this.target;
    if (moving) {
      var d = this.target - this.p, v = dt * SPEED * Math.max(1, Math.abs(d));
      this.p = Math.abs(d) <= v ? this.target : this.p + Math.sign(d) * v;
    } else if (this.auto) {
      this.hold += dt;
      if (this.hold > this.hold_s) {
        if (this.target < this.n - 1) { this.select(this.target + 1); this.hold = 0; }
        else this.auto = false;
      }
    }
    this.t += dt;
    this.render();
    return this.p !== this.target || this.auto || this.def.ambient;
  };

  function loop(now) {
    var dt = clamp((now - last) / 1000, 0, 0.05); last = now;
    var any = false;
    figs.forEach(function (f) {
      if (!f.visible || f.broken) return;
      try { if (f.tick(dt)) any = true; }
      catch (err) { f.broken = true; if (window.console) console.error(err); }
    });
    if (any && !reduce) requestAnimationFrame(loop); else running = false;
  }
  function wake() {
    if (running || reduce) return;
    running = true; last = performance.now();
    requestAnimationFrame(loop);
  }

  function setup() {
    readColors();
    document.querySelectorAll('.fig[data-fig]').forEach(function (el) {
      var def = DEFS[el.getAttribute('data-fig')];
      if (!def) return;
      var f = new Fig(el, def);
      if (def === DEFS.montage) f.state.cap = el.querySelector('.hero-cap');
      figs.push(f);
    });
    var ro = new ResizeObserver(function (entries) {
      entries.forEach(function (e) { figs.forEach(function (f) { if (f.canvas === e.target) f.resize(); }); });
    });
    figs.forEach(function (f) { ro.observe(f.canvas); });

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var f = figs.filter(function (x) { return x.el === e.target; })[0];
        if (!f) return;
        f.visible = e.isIntersecting;
        if (f.visible && !f.played && !reduce) { f.played = true; f.auto = true; f.hold = f.hold_s * 0.5; }
        if (f.visible) wake();
      });
    }, { threshold: 0.35 });
    figs.forEach(function (f) { io.observe(f.el); });

    function recolor() { readColors(); figs.forEach(function (f) { f.render(); }); }
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolor);
    document.addEventListener('themechange', recolor);
    reduceMQ.addEventListener('change', function () { location.reload(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(recolor);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();
