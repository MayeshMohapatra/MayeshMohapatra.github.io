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

  /* ═════════════ Fig 1 · agent loop ═════════════ */
  var agents = {
    ambient: true,
    init: function () {
      var r = rng(7), pts = [];
      for (var i = 0; i < 34; i++) {
        var x = r();
        pts.push([x, clamp(0.22 + 0.55 * x + gauss(r) * 0.1, 0.04, 0.96)]);
      }
      return { pts: pts };
    },
    draw: function (ctx, w, h, p, t, S) {
      var f = fs(w), lw = Math.max(1, w / 420);
      ctx.lineWidth = lw;
      // data panel
      var dx = w * 0.06, dy = h * 0.22, dw = w * 0.3, dh = h * 0.56;
      var dAct = Math.max(near(p, 0), near(p, 4));
      ctx.strokeStyle = rgba(mix(C.ink3, C.accent, dAct));
      ctx.beginPath(); ctx.moveTo(dx, dy); ctx.lineTo(dx, dy + dh); ctx.lineTo(dx + dw, dy + dh); ctx.stroke();
      mono(ctx, f); ctx.fillStyle = rgba(dAct > 0.5 ? C.ink : C.ink3); ctx.textAlign = 'left';
      ctx.fillText('data', dx, dy - f * 0.9);
      ctx.fillStyle = rgba(C.ink2, 0.85);
      S.pts.forEach(function (q) {
        ctx.beginPath(); ctx.arc(dx + 6 + q[0] * (dw - 12), dy + dh - 6 - q[1] * (dh - 12), Math.max(1.6, w / 230), 0, TAU); ctx.fill();
      });
      // fitted line during test
      var e = seg(p, 3);
      if (e > 0) {
        ctx.strokeStyle = rgba(C.accent); ctx.lineWidth = lw * 1.8;
        var x1 = dx + 6, y1 = dy + dh - 6 - 0.22 * (dh - 12);
        var x2 = dx + 6 + e * (dw - 12), y2 = dy + dh - 6 - (0.22 + 0.55 * e) * (dh - 12);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.lineWidth = lw;
      }

      // nodes
      var bw = w * 0.2, bh = h * 0.11;
      var N = [
        { x: w * 0.6, y: h * 0.22, label: 'propose' },
        { x: w * 0.86, y: h * 0.22, label: 'critique' },
        { x: w * 0.86, y: h * 0.78, label: 'rank' },
        { x: w * 0.6, y: h * 0.78, label: 'test' }
      ];
      var inP = { x: dx + dw + 4, y: dy + dh * 0.12 }, outP = { x: dx + dw + 4, y: dy + dh * 0.9 };
      var edge = rgba(C.ink3, 0.9);
      arrow(ctx, inP.x, inP.y, N[0].x - bw / 2 - 4, N[0].y, edge);
      arrow(ctx, N[0].x + bw / 2 + 4, N[0].y, N[1].x - bw / 2 - 4, N[1].y, edge);
      arrow(ctx, N[1].x, N[1].y + bh / 2 + 4, N[2].x, N[2].y - bh / 2 - 4, edge);
      arrow(ctx, N[2].x - bw / 2 - 4, N[2].y, N[3].x + bw / 2 + 4, N[3].y, edge);
      // test → data (dashed, flows at the end)
      ctx.setLineDash([4, 4]);
      ctx.lineDashOffset = -t * 18;
      arrow(ctx, N[3].x - bw / 2 - 4, N[3].y, outP.x, outP.y, rgba(mix(C.ink3, C.accent, seg(p, 3))));
      ctx.setLineDash([]);

      N.forEach(function (n, i) {
        var act = near(p, i + 1);
        rrect(ctx, n.x - bw / 2, n.y - bh / 2, bw, bh, 4);
        ctx.fillStyle = rgba(C.paper); ctx.fill();
        ctx.lineWidth = lw * (1 + act);
        ctx.strokeStyle = rgba(mix(C.ink3, C.accent, act)); ctx.stroke();
        mono(ctx, f, act > 0.5 ? 500 : 400); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = rgba(act > 0.5 ? C.ink : C.ink2);
        ctx.fillText(n.label, n.x, n.y + 1);
      });
      ctx.lineWidth = lw;

      // hypotheses
      var a = seg(p, 0), c = seg(p, 1), rk = seg(p, 2);
      if (a > 0) {
        var cx = w * 0.73, top = h * 0.39, gap = h * 0.08, cw = w * 0.1, ch = h * 0.058;
        var order = [[0, 1], [1, 2], [2, 0]]; // [from row, to row] for H1, H2, H3
        var score = [0.6, 0.2, 0.9];
        for (var k = 0; k < 3; k++) {
          var row = lerp(order[k][0], order[k][1], rk);
          var y = top + row * gap, x = cx - cw / 2 - w * 0.04;
          var dead = k === 1 ? c : 0;
          var win = k === 2 ? seg(p, 3) : 0;
          ctx.globalAlpha = a * (1 - dead * 0.6);
          rrect(ctx, x, y, cw, ch, 3);
          ctx.fillStyle = rgba(C.paper); ctx.fill();
          ctx.strokeStyle = rgba(mix(C.ink3, C.accent, win)); ctx.lineWidth = lw * (1 + win); ctx.stroke();
          mono(ctx, f * 0.92); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = rgba(C.ink);
          ctx.fillText('H' + (k + 1), x + cw / 2, y + ch / 2 + 1);
          if (dead > 0) {
            ctx.strokeStyle = rgba(C.accent); ctx.lineWidth = lw * 1.4;
            ctx.beginPath(); ctx.moveTo(x - 3, y + ch / 2); ctx.lineTo(x - 3 + (cw + 6) * dead, y + ch / 2); ctx.stroke();
          }
          // score bar while ranking
          if (rk > 0 && k !== 1) {
            ctx.fillStyle = rgba(k === 2 ? C.accent : C.ink3, 0.9);
            ctx.fillRect(x + cw + 6, y + ch * 0.35, w * 0.07 * score[k] * rk, ch * 0.3);
          }
          ctx.globalAlpha = 1;
        }
      }
      // pulse on test node when finished
      var end = seg(p, 3);
      if (end > 0.99 && !reduce) {
        var ph = (t % 2.4) / 2.4;
        ctx.strokeStyle = rgba(C.accent, 0.5 * (1 - ph));
        rrect(ctx, N[3].x - bw / 2 - ph * 10, N[3].y - bh / 2 - ph * 10, bw + ph * 20, bh + ph * 20, 6);
        ctx.stroke();
      }
      ctx.textBaseline = 'alphabetic';
    }
  };

  /* ═════════════ Fig 2 · heart from slices ═════════════ */
  var heart = {
    ambient: true,
    init: function () { return {}; },
    draw: function (ctx, w, h, p, t, S) {
      var a = seg(p, 0), b = seg(p, 1);
      var lw = Math.max(1, w / 420);
      var cx = w * 0.5, top = h * 0.2, H = h * 0.64, R = Math.min(w * 0.2, h * 0.27), k = 0.34;
      var rot = reduce ? 0.6 : 0.6 + t * 0.22;
      var beat = 0;
      if (!reduce && b > 0) {
        var ph = (t % 1.15) / 1.15;
        beat = Math.exp(-Math.pow((ph - 0.12) / 0.07, 2)) + 0.45 * Math.exp(-Math.pow((ph - 0.32) / 0.08, 2));
      }
      var squeeze = 1 - 0.07 * beat * b;
      var Z0 = 0.04, M = 40;

      function pt(z, th) {
        var prof = Math.sqrt(Math.max(0, 1 - Math.pow(z, 2.2)));
        var r = R * prof * (1 + 0.09 * Math.cos(th - rot)) * squeeze;
        return [cx + r * Math.cos(th) + z * z * R * 0.18, top + z * H * (1 - 0.03 * beat * b) + r * Math.sin(th) * k];
      }
      function ring(z, colFront, colBack, width) {
        ctx.lineWidth = width;
        for (var j = 0; j < M; j++) {
          var t0 = j / M * TAU, t1 = (j + 1) / M * TAU;
          var front = Math.sin((t0 + t1) / 2) > 0;
          if (!colBack && !front) continue;
          ctx.strokeStyle = front ? colFront : colBack;
          var p0 = pt(z, t0), p1 = pt(z, t1);
          ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
        }
      }

      // imaging planes
      var slices = [0.1, 0.26, 0.42, 0.58, 0.74, 0.88];
      var planeA = 1 - a * 0.85;
      if (planeA > 0.02) {
        ctx.strokeStyle = rgba(C.ink3, 0.35 * planeA); ctx.lineWidth = lw;
        slices.forEach(function (z) {
          var y = top + z * H, ex = R * 1.45, ey = R * k * 1.25, sk = R * 0.25;
          ctx.beginPath();
          ctx.moveTo(cx - ex + sk, y - ey); ctx.lineTo(cx + ex + sk, y - ey);
          ctx.lineTo(cx + ex - sk, y + ey); ctx.lineTo(cx - ex - sk, y + ey); ctx.closePath(); ctx.stroke();
        });
      }

      // implicit field: dense rings + meridians
      if (a > 0 && b < 1) {
        var fa = a * (1 - b);
        for (var i = 0; i <= 22; i++) {
          var z = Z0 + (0.97 - Z0) * i / 22;
          ring(z, rgba(C.ink2, 0.55 * fa), rgba(C.ink3, 0.18 * fa), lw * 0.8);
        }
        ctx.lineWidth = lw * 0.8;
        for (var m = 0; m < 16; m++) {
          var th = m / 16 * TAU;
          var front = Math.sin(th) > 0;
          ctx.strokeStyle = rgba(front ? C.ink2 : C.ink3, (front ? 0.45 : 0.15) * fa);
          ctx.beginPath();
          for (var s = 0; s <= 24; s++) {
            var q = pt(Z0 + (0.995 - Z0) * s / 24, th);
            if (s) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]);
          }
          ctx.stroke();
        }
      }

      // surface
      if (b > 0) {
        var quads = [], NR = 22;
        for (var ii = 0; ii < NR; ii++) {
          var z0 = Z0 + (0.995 - Z0) * ii / NR, z1 = Z0 + (0.995 - Z0) * (ii + 1) / NR;
          for (var jj = 0; jj < M; jj++) {
            var a0 = jj / M * TAU, a1 = (jj + 1) / M * TAU, am = (a0 + a1) / 2;
            quads.push({ d: Math.sin(am), th: am, q: [pt(z0, a0), pt(z0, a1), pt(z1, a1), pt(z1, a0)], z: z0 });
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
        // open base: myocardial wall rim and the dark cavity inside it
        function capPath(sc) {
          var b0 = pt(Z0, 0), cxx = 0, cyy = 0, ps = [];
          for (var c2 = 0; c2 < M; c2++) { var bp = pt(Z0, c2 / M * TAU); ps.push(bp); cxx += bp[0]; cyy += bp[1]; }
          cxx /= M; cyy /= M;
          ctx.beginPath();
          ps.forEach(function (q, i) { var x = cxx + (q[0] - cxx) * sc, y = cyy + (q[1] - cyy) * sc; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
          ctx.closePath();
        }
        capPath(1); ctx.fillStyle = rgba(mix(C.accent, [255, 236, 225], 0.35), b); ctx.fill();
        capPath(0.74); ctx.fillStyle = rgba(mix(C.accent, [24, 10, 6], 0.78), b); ctx.fill();
      }

      // contours (the input) stay on top
      slices.forEach(function (z) {
        ring(z, rgba(C.accent, 1 - b * 0.35), b < 1 ? rgba(C.accent, 0.35 * (1 - b)) : null, lw * 1.6);
      });
      var dotA = 1 - a;
      if (dotA > 0.02) {
        ctx.fillStyle = rgba(C.accent, dotA);
        slices.forEach(function (z) {
          for (var d = 0; d < 10; d++) {
            var th2 = d / 10 * TAU + 0.3, q2 = pt(z, th2);
            ctx.beginPath(); ctx.arc(q2[0], q2[1], Math.max(1.6, w / 260), 0, TAU); ctx.fill();
          }
        });
      }

      // annotations
      var f = fs(w);
      mono(ctx, f); ctx.textAlign = 'left'; ctx.fillStyle = rgba(C.ink3);
      var lab = p < 0.5 ? '6 short-axis contours' : p < 1.5 ? 'f(x) = signed distance' : 'surface  f(x) = 0';
      ctx.fillText(lab, w * 0.05, h * 0.08 + f);
    }
  };

  /* ═════════════ Fig 3 · reverse diffusion ═════════════ */
  var diffusion = {
    ambient: false,
    init: function () {
      var N = 28, off = document.createElement('canvas');
      off.width = off.height = N;
      var o = off.getContext('2d');
      o.scale(N / 100, N / 100);
      o.fillStyle = '#000';
      // small perched bird
      o.beginPath(); o.ellipse(46, 54, 24, 15, -0.35, 0, TAU); o.fill();          // body
      o.beginPath(); o.arc(68, 34, 11, 0, TAU); o.fill();                          // head
      o.beginPath(); o.moveTo(77, 31); o.lineTo(92, 33); o.lineTo(77, 39); o.fill(); // beak
      o.beginPath(); o.moveTo(28, 60); o.lineTo(6, 78); o.lineTo(14, 82); o.lineTo(36, 68); o.fill(); // tail
      o.fillRect(40, 66, 4, 18); o.fillRect(50, 64, 4, 20);                        // legs
      o.fillRect(18, 84, 70, 4);                                                   // branch
      var d = o.getImageData(0, 0, N, N).data, x0 = [], eps = [], r = rng(11);
      for (var i = 0; i < N * N; i++) { x0.push((d[i * 4 + 3] / 255) * 2 - 1); eps.push(gauss(r)); }
      return { N: N, x0: x0, eps: eps };
    },
    draw: function (ctx, w, h, p, t, S) {
      var ts = [1000, 600, 250, 0];
      var i = Math.min(2, Math.floor(p)), tt = lerp(ts[i], ts[i + 1], clamp(p - i));
      var ab = Math.pow(Math.cos(((tt / 1000) + 0.008) / 1.008 * Math.PI / 2), 2);
      var sa = Math.sqrt(ab), sn = Math.sqrt(1 - ab);
      var N = S.N, G = Math.min(w * 0.56, h * 0.8), cell = G / N;
      var gx = w * 0.08, gy = (h - G) / 2;
      var gap = cell > 6 ? 1 : 0.5;
      for (var y = 0; y < N; y++) {
        for (var x = 0; x < N; x++) {
          var k = y * N + x;
          var v = sa * S.x0[k] + sn * S.eps[k];
          var b = clamp((v + 1) / 2);
          ctx.fillStyle = rgba(mix(C.paper, C.ink, b));
          ctx.fillRect(gx + x * cell, gy + y * cell, cell - gap, cell - gap);
        }
      }
      // right-hand readout
      var rx = gx + G + w * 0.06, f = fs(w);
      mono(ctx, f); ctx.textAlign = 'left'; ctx.fillStyle = rgba(C.ink3);
      ctx.fillText('timestep', rx, gy + f);
      mono(ctx, f * 2.4, 500); ctx.fillStyle = rgba(C.accent);
      ctx.fillText(String(Math.round(tt)), rx, gy + f * 4);
      var bw = w - rx - w * 0.06, bh = Math.max(4, h * 0.022);
      function bar(label, val, y) {
        mono(ctx, f); ctx.fillStyle = rgba(C.ink3); ctx.fillText(label, rx, y);
        ctx.fillStyle = rgba(C.rule); ctx.fillRect(rx, y + f * 0.6, bw, bh);
        ctx.fillStyle = rgba(C.ink2); ctx.fillRect(rx, y + f * 0.6, bw * val, bh);
      }
      bar('signal √ᾱ', sa, gy + G * 0.5);
      bar('noise √(1−ᾱ)', sn, gy + G * 0.5 + f * 3.4);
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

  /* ═════════════ Fig 5 · cyclone ═════════════ */
  var cyclone = {
    ambient: true,
    init: function () {
      var Nn = 32, grid = [], r = rng(5);
      for (var i = 0; i < Nn * Nn; i++) grid.push(r());
      function vn(x, y) {
        var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
        var g = function (a, b) { return grid[((b % Nn + Nn) % Nn) * Nn + ((a % Nn + Nn) % Nn)]; };
        var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
        return lerp(lerp(g(xi, yi), g(xi + 1, yi), u), lerp(g(xi, yi + 1), g(xi + 1, yi + 1), u), v);
      }
      var S = 256, tex = document.createElement('canvas');
      tex.width = tex.height = S;
      var o = tex.getContext('2d'), img = o.createImageData(S, S);
      for (var y = 0; y < S; y++) {
        for (var x = 0; x < S; x++) {
          var dx = (x - S / 2) / (S / 2), dy = (y - S / 2) / (S / 2);
          var rr = Math.sqrt(dx * dx + dy * dy), ph = Math.atan2(dy, dx);
          var n = vn(x / 14, y / 14) * 0.6 + vn(x / 6, y / 6) * 0.4;
          var arms = 0.5 + 0.5 * Math.cos(2 * ph + 6.5 * Math.log(rr + 0.06) + n * 3.2);
          var v = Math.pow(arms, 1.6) * Math.exp(-rr * 2.1) * 1.5;
          v += Math.exp(-Math.pow(rr / 0.2, 2)) * 0.75;
          v *= 1 - 0.95 * Math.exp(-Math.pow(rr / 0.04, 2));
          v *= 0.45 + 1.1 * n * n; v += Math.max(0, vn(x / 9 + 40, y / 9) - 0.62) * 1.4 * clamp((rr - 0.45) / 0.3);
          v *= clamp((1 - rr) / 0.25);
          var g = Math.round(clamp(v) * 245);
          var k = (y * S + x) * 4;
          img.data[k] = g; img.data[k + 1] = g; img.data[k + 2] = Math.min(255, g + 6); img.data[k + 3] = Math.round(clamp(v * 1.6) * 255);
        }
      }
      o.putImageData(img, 0, 0);
      return { tex: tex };
    },
    draw: function (ctx, w, h, p, t, S) {
      var a = seg(p, 0), b = seg(p, 1);
      var px = w * 0.05, py = h * 0.07, pw = w * 0.62, ph = h * 0.86;
      var lw = Math.max(1, w / 420), f = fs(w);
      ctx.save();
      ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip();
      ctx.fillStyle = '#121416'; ctx.fillRect(px, py, pw, ph);
      // faint background noise clouds via a second, larger, slower texture draw
      var cx = px + pw * 0.54, cy = py + ph * 0.5, D = ph * 1.35;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(reduce ? 0 : -t * 0.12); ctx.drawImage(S.tex, -D / 2, -D / 2, D, D); ctx.restore();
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
      mono(ctx, f * 0.85); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.textAlign = 'right';
      ctx.fillText('IR 10.8 µm', px + pw - 6, py + f + 2);

      // detection
      if (a > 0) {
        var bs = lerp(pw * 0.92, ph * 0.26, a), x0 = cx - bs / 2, y0 = cy - bs / 2, c = bs * 0.22;
        var acc = rgba(C.accent, a);
        ctx.strokeStyle = acc; ctx.lineWidth = lw * 1.6;
        [[x0, y0, 1, 1], [x0 + bs, y0, -1, 1], [x0, y0 + bs, 1, -1], [x0 + bs, y0 + bs, -1, -1]].forEach(function (k) {
          ctx.beginPath(); ctx.moveTo(k[0] + c * k[2], k[1]); ctx.lineTo(k[0], k[1]); ctx.lineTo(k[0], k[1] + c * k[3]); ctx.stroke();
        });
        ctx.lineWidth = lw;
        ctx.beginPath(); ctx.moveTo(cx - 7, cy); ctx.lineTo(cx + 7, cy); ctx.moveTo(cx, cy - 7); ctx.lineTo(cx, cy + 7); ctx.stroke();
        var lon = 84 + 8 * (cx - px) / pw, lat = 20 - 8 * (cy - py) / ph;
        mono(ctx, f, 500); ctx.textAlign = 'left'; ctx.fillStyle = acc;
        var lx = x0 + bs + 6, ly = y0 + f;
        ctx.fillStyle = rgba([18, 20, 22], 0.7 * a);
        var label = lat.toFixed(1) + '°N ' + lon.toFixed(1) + '°E';
        var tw = ctx.measureText(label).width;
        if (lx + tw > px + pw - 4) lx = x0 - tw - 6;
        ctx.fillRect(lx - 3, ly - f, tw + 6, f * 1.4);
        ctx.fillStyle = acc; ctx.fillText(label, lx, ly);
      }
      ctx.restore();

      // intensity ladder
      var cls = ['D', 'DD', 'CS', 'SCS', 'VSCS', 'ESCS', 'SuCS'];
      var lx2 = px + pw + w * 0.05, top = py + f * 2.6, rowH = (ph - f * 2.6) / cls.length, sq = Math.min(rowH * 0.5, 12);
      var lad = 0.35 + 0.65 * b;
      mono(ctx, f); ctx.textAlign = 'left'; ctx.fillStyle = rgba(C.ink3);
      ctx.fillText('intensity', lx2, py + f);
      var level = b * 5;
      for (var r2 = 0; r2 < cls.length; r2++) {
        var idx = cls.length - 1 - r2;
        var y = top + r2 * rowH + rowH / 2;
        var on = clamp(level - idx);
        var isHit = idx === 4 && b > 0.98;
        ctx.strokeStyle = rgba(C.ink3, lad); ctx.lineWidth = lw;
        ctx.strokeRect(lx2, y - sq / 2, sq, sq);
        if (on > 0) { ctx.fillStyle = rgba(C.accent, on * (idx === 4 ? 1 : 0.45)); ctx.fillRect(lx2, y - sq / 2, sq, sq); }
        mono(ctx, f, isHit ? 500 : 400);
        ctx.fillStyle = rgba(isHit ? C.ink : C.ink3, isHit ? 1 : lad);
        ctx.fillText(cls[idx], lx2 + sq + 8, y + f * 0.35);
      }
    }
  };

  var DEFS = { agents: agents, heart: heart, diffusion: diffusion, splat: splat, cyclone: cyclone };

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
      if (this.hold > HOLD) {
        if (this.target < this.n - 1) { this.select(this.target + 1); this.hold = 0; }
        else this.auto = false;
      }
    }
    this.t += dt;
    this.render();
    return this.p !== this.target || this.auto || this.def.ambient;
  };

  function loop(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    var any = false;
    figs.forEach(function (f) { if (f.visible && f.tick(dt)) any = true; });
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
      if (def) figs.push(new Fig(el, def));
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
        if (f.visible && !f.played && !reduce) { f.played = true; f.auto = true; f.hold = HOLD * 0.5; }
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
