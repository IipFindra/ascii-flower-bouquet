/**
 * geometry.js — Pembentuk Point-Cloud 3D Buket Bunga & Kupu-Kupu Biru
 *
 * Komponen:
 *  1. Kertas wrapping berlapis (lipatan sudut ala florist Korea + rok bawah)
 *  2. Pita satin & simpul pita ganda di pinggang buket
 *  3. 7 Bunga Lily Stargazer utama (6 kelopak bergelombang, bintik merah tua, benang sari & kuncup)
 *  4. 18 Bunga Mawar dusty-pink & champagne-cream (spiral sudut emas / phyllotaxis)
 *  5. Daun hijau gelap bergaris tengah & bola bayangan dalam (anti lubang hitam)
 *  6. Klaster bunga baby's breath putih kecil di sela-sela buket
 *  7. Kupu-kupu Blue Morpho 3D dengan sayap depan/belakang & animasi kepakan
 */
(function (app) {
  const M = app.Math3D;
  const CFG = app.CONFIG;
  const PAL = CFG.palette;

  const DOME_CENTER = [0.0, 1.45, -0.05];

  // Buffer dinamis yang dikonversi ke TypedArray saat build selesai
  function createBuilder() {
    const px = [], py = [], pz = [];
    const nx = [], ny = [], nz = [];
    const cr = [], cg = [], cb = [];
    const ord = [], mat = [], ph = [];
    const sx = [], sy = [], sz = []; // vektor arah scatter partikel saat assembly

    const rng = M.createRng(9192026);

    return {
      push(x, y, z, nxx, nyy, nzz, r, g, b, order, material, phase) {
        px.push(x); py.push(y); pz.push(z);
        nx.push(nxx); ny.push(nyy); nz.push(nzz);
        cr.push(M.clamp(r, 0, 255));
        cg.push(M.clamp(g, 0, 255));
        cb.push(M.clamp(b, 0, 255));
        ord.push(M.clamp(order, 0, 1));
        mat.push(material);
        ph.push(phase !== undefined ? phase : rng() * M.TAU);
        // arah hamburan partikel melayang dari luar-bawah/kiri ke posisi buket
        const ang = rng() * M.TAU;
        const rad = 0.6 + rng() * 2.2;
        sx.push(Math.cos(ang) * rad - 0.55);
        sy.push(-0.4 + rng() * 1.9);
        sz.push(Math.sin(ang) * rad * 0.8);
      },

      addGrid(pos, normals, colors, nyCount, nxCount, orderBase, orderSpan, material, phaseBias) {
        for (let r = 0; r < nyCount; r++) {
          const rf = nyCount > 1 ? r / (nyCount - 1) : 0.5;
          for (let c = 0; c < nxCount; c++) {
            const i = (r * nxCount + c) * 3;
            const noise = (rng() - 0.5) * 0.10;
            const o = M.clamp(orderBase + orderSpan * rf + noise, 0.0, 0.99);
            this.push(
              pos[i], pos[i + 1], pos[i + 2],
              normals[i], normals[i + 1], normals[i + 2],
              colors[i], colors[i + 1], colors[i + 2],
              o, material, phaseBias + rng() * 0.7
            );
          }
        }
      },

      finalize() {
        return {
          count: px.length,
          px: new Float32Array(px),
          py: new Float32Array(py),
          pz: new Float32Array(pz),
          nx: new Float32Array(nx),
          ny: new Float32Array(ny),
          nz: new Float32Array(nz),
          cr: new Float32Array(cr),
          cg: new Float32Array(cg),
          cb: new Float32Array(cb),
          order: new Float32Array(ord),
          mat: new Uint8Array(mat),
          phase: new Float32Array(ph),
          sx: new Float32Array(sx),
          sy: new Float32Array(sy),
          sz: new Float32Array(sz)
        };
      }
    };
  }

  function domeOrigin(axis, rx, ry, rz) {
    const a = M.normalize(axis[0], axis[1], axis[2]);
    return [
      DOME_CENTER[0] + a[0] * rx,
      DOME_CENTER[1] + a[1] * ry,
      DOME_CENTER[2] + a[2] * rz
    ];
  }

  // Kode material: 0=paper, 1=ribbon, 2=rose, 3=lily, 4=leaf, 5=breath, 6=stamen
  const MAT = { PAPER: 0, RIBBON: 1, ROSE: 2, LILY: 3, LEAF: 4, BREATH: 5, STAMEN: 6 };

  // 1. Kertas Pembungkus Berlapis + Rok Bawah
  function buildWrapper(builder) {
    const layers = [
      { corners: 5, turn: 0.20, rOff: 0.00, yOff: 0.00, hBoost: 0.00, na: 168, ns: 82 },
      { corners: 6, turn: 0.72, rOff: 0.16, yOff: 0.06, hBoost: 0.28, na: 168, ns: 82 }
    ];

    layers.forEach((L, layerIdx) => {
      const na = L.na;
      const ns = L.ns;
      const pos = new Float32Array(ns * na * 3);
      const col = new Float32Array(ns * na * 3);

      for (let ri = 0; ri < ns; ri++) {
        const s = ri / (ns - 1);
        const waistS = 0.39;
        const below = M.smoothstep(waistS, 0.0, s);
        const above = M.smoothstep(waistS, 1.0, s);
        // sedikit membulat di ujung paling bawah agar rok tidak terlihat kaku
        const bottomTuck = 1.0 - 0.12 * M.smoothstep(0.08, 0.0, s);

        for (let ci = 0; ci < na; ci++) {
          const a = (ci / na) * M.TAU;
          const rawMod = ((a / M.TAU) * L.corners + L.turn) % 1.0;
          const wedge = Math.abs(rawMod * 2.0 - 1.0);
          const frontFac = Math.max(0, Math.cos(a));
          const backFac = Math.max(0, -Math.cos(a));
          const sideFac = Math.abs(Math.sin(a));

          const fold = Math.sin(a * L.corners * 3.0 + 1.4 * layerIdx) * 0.58 +
                       Math.sin(a * L.corners * 5.0 + 2.0) * 0.42;
          const cornerLift = Math.pow(wedge, 1.35) * Math.pow(above, 1.15) * (0.24 + 0.76 * (1.0 - frontFac));

          // Bagian samping sedikit lebih ramping agar siluet bunga dominan seperti video
          const rAboveTarget = 1.98 + 1.16 * sideFac + 1.12 * backFac + L.rOff;
          const rBase = 0.56 + 0.66 * Math.pow(below, 0.85) * bottomTuck +
                        (rAboveTarget - 0.56) * Math.pow(above, 0.90);
          const r = rBase + 0.28 * cornerLift - 0.13 * fold * (above * 0.88 + below * 0.36);

          const zScale = 0.84 - 0.14 * below;
          const x = r * Math.sin(a);
          const z = r * Math.cos(a) * zScale - 0.36 * frontFac * Math.pow(above, 0.82);

          const topY = -0.18 + 1.72 * Math.pow(sideFac, 1.12) + 2.95 * Math.pow(backFac, 1.08) +
                       0.34 * cornerLift + L.hBoost;
          const yBelow = -2.06 - 2.92 * Math.pow(below, 0.92) - 0.09 * Math.cos(a * 5.0) * below;
          const yAbove = -2.06 + (topY + 2.06) * Math.pow(above, 0.88) + L.yOff * above;
          const y = s < waistS ? yBelow : yAbove;

          const idx = (ri * na + ci) * 3;
          pos[idx] = x;
          pos[idx + 1] = y;
          pos[idx + 2] = z;

          // Shading lipatan kertas pastel pink dengan bayangan di pinggang & tepi terang
          const waistCrease = Math.exp(-Math.pow((s - waistS) / 0.065, 2));
          const tone = 0.56 + 0.13 * fold + 0.22 * M.smoothstep(0.50, 1.0, s) +
                       0.12 * layerIdx - 0.42 * waistCrease;
          let c = M.mixRgb(PAL.paperDark, PAL.paperLight, tone);
          // Aksen tepi atas kertas yang berkilau lembut
          const rimMix = 0.72 * M.smoothstep(0.90, 0.995, s) + 0.48 * M.smoothstep(0.05, 0.0, s);
          c = M.mixRgb(c, PAL.paperRim, Math.min(0.85, rimMix));
          // Lipatan depan bawah pita sedikit lebih pucat
          if (frontFac > 0.45 && s < waistS) {
            c = M.mixRgb(c, PAL.paperInner, 0.22 * (1.0 - waistCrease));
          }
          col[idx] = c[0];
          col[idx + 1] = c[1];
          col[idx + 2] = c[2];
        }
      }

      const nrm = M.computeGridNormals(pos, ns, na);
      // Muncul lebih dulu dari bawah (0.04) hingga tepi atas (0.58)
      builder.addGrid(pos, nrm, col, ns, na, 0.04 + layerIdx * 0.04, 0.50, MAT.PAPER, 0.0);
    });
  }

  // 2. Pita Satin & Simpul Ganda di Pinggang
  function buildRibbon(builder) {
    // Sabuk pita melingkari pinggang
    {
      const ny = 10, na = 96;
      const pos = new Float32Array(ny * na * 3);
      const col = new Float32Array(ny * na * 3);
      for (let r = 0; r < ny; r++) {
        const vf = r / (ny - 1);
        const y = M.lerp(-2.24, -1.86, vf);
        const bulge = 1.0 + 0.04 * Math.sin(vf * Math.PI);
        for (let c = 0; c < na; c++) {
          const a = (c / na) * M.TAU;
          const rad = 0.635 * bulge;
          const i = (r * na + c) * 3;
          pos[i] = rad * Math.sin(a);
          pos[i + 1] = y;
          pos[i + 2] = rad * Math.cos(a) * 0.88;
          const sheen = 0.48 + 0.44 * Math.sin(vf * Math.PI) + 0.14 * Math.cos(a * 2.0);
          const cc = M.mixRgb(PAL.ribbonDark, PAL.ribbonLight, sheen);
          col[i] = cc[0]; col[i + 1] = cc[1]; col[i + 2] = cc[2];
        }
      }
      builder.addGrid(pos, M.computeGridNormals(pos, ny, na), col, ny, na, 0.24, 0.14, MAT.RIBBON, 0.2);
    }

    // Simpul tengah
    {
      const ny = 12, na = 24;
      const pos = new Float32Array(ny * na * 3);
      const col = new Float32Array(ny * na * 3);
      for (let r = 0; r < ny; r++) {
        const vf = r / (ny - 1);
        const phi = (vf - 0.5) * Math.PI;
        for (let c = 0; c < na; c++) {
          const uf = c / (na - 1);
          const theta = (uf - 0.5) * Math.PI * 1.15;
          const x = 0.17 * Math.sin(theta) * Math.cos(phi * 0.7);
          const y = -2.05 + 0.19 * Math.sin(phi);
          const z = 0.65 + 0.18 * Math.cos(theta) * Math.cos(phi);
          const i = (r * na + c) * 3;
          pos[i] = x; pos[i + 1] = y; pos[i + 2] = z;
          const cc = M.mixRgb(PAL.ribbonDark, PAL.ribbonLight, 0.52 + 0.45 * Math.cos(phi) * Math.cos(theta));
          col[i] = cc[0]; col[i + 1] = cc[1]; col[i + 2] = cc[2];
        }
      }
      builder.addGrid(pos, M.computeGridNormals(pos, ny, na), col, ny, na, 0.26, 0.12, MAT.RIBBON, 0.25);
    }

    // Dua sayap pita (kiri & kanan)
    [-1, 1].forEach((side) => {
      const nw = 12, nt = 48;
      const pos = new Float32Array(nw * nt * 3);
      const col = new Float32Array(nw * nt * 3);
      for (let r = 0; r < nw; r++) {
        const w = (r / (nw - 1)) * 2 - 1;
        for (let c = 0; c < nt; c++) {
          const t = (c / (nt - 1)) * M.TAU;
          const arch = Math.sin(t * 0.5);
          const x = side * (0.10 + 0.66 * arch + 0.04 * Math.sin(t * 1.5));
          const y = -2.05 + 0.26 * Math.sin(t) + 0.13 * w * (0.35 + 0.65 * arch);
          const z = 0.66 + 0.24 * arch * Math.cos(w * 0.85) + 0.04 * Math.cos(t);
          const i = (r * nt + c) * 3;
          pos[i] = x; pos[i + 1] = y; pos[i + 2] = z;
          const fold = 0.52 + 0.36 * (1 - w * w) + 0.18 * Math.sin(t * 0.5) - 0.18 * Math.cos(t);
          const cc = M.mixRgb(PAL.ribbonDark, PAL.ribbonLight, fold);
          col[i] = cc[0]; col[i + 1] = cc[1]; col[i + 2] = cc[2];
        }
      }
      builder.addGrid(pos, M.computeGridNormals(pos, nw, nt), col, nw, nt, 0.28, 0.12, MAT.RIBBON, 0.3);
    });

    // Dua ekor pita menjuntai lembut ke bawah
    [-1, 1].forEach((side) => {
      const ns = 30, nw = 10;
      const pos = new Float32Array(ns * nw * 3);
      const col = new Float32Array(ns * nw * 3);
      for (let r = 0; r < ns; r++) {
        const s = r / (ns - 1);
        for (let c = 0; c < nw; c++) {
          const w = (c / (nw - 1)) * 2 - 1;
          const notch = s > 0.86 ? (1.0 - Math.abs(w)) * 0.16 * M.smoothstep(0.86, 1.0, s) : 0.0;
          const x = side * (0.09 + 0.44 * s + 0.08 * Math.sin(s * 3.8)) + w * (0.085 + 0.065 * s);
          const y = -2.14 - 1.38 * (s - notch);
          const z = 0.72 + 0.16 * Math.sin(s * 2.5) + 0.03 * (1 - w * w) + side * 0.02 * s;
          const i = (r * nw + c) * 3;
          pos[i] = x; pos[i + 1] = y; pos[i + 2] = z;
          const tone = 0.46 + 0.34 * (1 - w * w) + 0.18 * Math.sin(s * 4.0) - 0.15 * s;
          const cc = M.mixRgb(PAL.ribbonDark, PAL.ribbonLight, tone);
          col[i] = cc[0]; col[i + 1] = cc[1]; col[i + 2] = cc[2];
        }
      }
      builder.addGrid(pos, M.computeGridNormals(pos, ns, nw), col, ns, nw, 0.22, 0.18, MAT.RIBBON, 0.35);
    });
  }

  // 3. Bunga Lily Stargazer (Hero!)
  function buildLily(builder, axis, size, spin, seed, orderStart) {
    const frame = M.flowerFrame(axis, spin);
    const origin = domeOrigin(axis, 2.34, 1.98, 2.28);

    // 6 kelopak (3 kelopak dalam lebih lebar, 3 kelopak luar lebih ramping)
    for (let p = 0; p < 6; p++) {
      const isInner = (p % 2) === 1;
      const ang = p * (M.TAU / 6.0);
      const cp = Math.cos(ang);
      const sp = Math.sin(ang);

      const ns = 28;
      const nu = 15;
      const pos = new Float32Array(ns * nu * 3);
      const col = new Float32Array(ns * nu * 3);

      for (let r = 0; r < ns; r++) {
        const s = r / (ns - 1);
        const shapeW = Math.sin(Math.PI * Math.pow(s, 0.72)) * (1.0 - 0.18 * s);
        const maxW = size * (isInner ? 0.37 : 0.31) * shapeW;
        // lengkungan khas lily membuka lalu melengkung ke belakang di ujung
        const flare = size * (0.14 * s + 0.88 * Math.pow(s, 1.32));
        const baseH = size * (0.50 * s - 0.42 * Math.pow(s, 2.55));
        const layerOff = isInner ? 0.045 : -0.015;

        for (let c = 0; c < nu; c++) {
          const u = (c / (nu - 1)) * 2 - 1;
          const au = Math.abs(u);
          // tepi kelopak bergelombang halus (ruffle)
          const ruffle = 0.036 * size * Math.pow(au, 2.0) * Math.sin(s * 14.0 + p * 1.3) * M.smoothstep(0.18, 0.85, s);
          const midrib = -0.048 * size * Math.exp(-Math.pow(au / 0.28, 2)) * Math.sin(s * Math.PI);
          const lx = flare * cp - (u * maxW) * sp;
          const lz = flare * sp + (u * maxW) * cp;
          const ly = baseH + layerOff + 0.042 * size * u * u * s + ruffle + midrib;

          const wp = M.applyFrame(frame, lx, ly, lz);
          const i = (r * nu + c) * 3;
          pos[i] = origin[0] + wp[0];
          pos[i + 1] = origin[1] + wp[1];
          pos[i + 2] = origin[2] + wp[2];

          // Pewarnaan otentik Lily Stargazer:
          // tenggorokan hijau-kuning -> pita tengah magenta tajam -> pinggir putih bersih
          const edgeMask = M.smoothstep(0.46, 0.90, au) + 0.48 * M.smoothstep(0.76, 1.0, s);
          const centerBand = 1.0 - M.smoothstep(0.10, 0.56, au);
          const midTone = 0.28 + 0.58 * centerBand * (1.0 - 0.55 * s);
          let cc = M.mixRgb(PAL.lilyMid, PAL.lilyCenter, M.clamp(midTone, 0, 1));
          // gradasi tepi putih bersinar
          cc = M.mixRgb(cc, PAL.lilyEdge, M.clamp(edgeMask * 0.92, 0, 0.96));
          // tenggorokan kehijauan lembut di pangkal
          const throat = M.smoothstep(0.28, 0.02, s) * (1.0 - 0.4 * au);
          cc = M.mixRgb(cc, PAL.lilyThroat, throat * 0.82);

          // bintik-bintik merah maroon tua di area tengah kelopak
          if (s > 0.14 && s < 0.72 && au < 0.68) {
            const h = M.hash2(r + p * 31, c + seed * 17, 13);
            if (h > 0.865) {
              cc = M.mixRgb(cc, PAL.lilySpot, 0.88);
            }
          }

          col[i] = cc[0]; col[i + 1] = cc[1]; col[i + 2] = cc[2];
        }
      }

      const nrm = M.computeGridNormals(pos, ns, nu);
      builder.addGrid(pos, nrm, col, ns, nu, orderStart + p * 0.022, 0.18, MAT.LILY, p * 0.5);
    }

    // 6 benang sari melengkung + kepala sari oranye kecokelatan
    for (let st = 0; st < 6; st++) {
      const ang = st * (M.TAU / 6.0) + 0.52;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const segs = 14;
      for (let k = 0; k <= segs; k++) {
        const s = k / segs;
        const rad = size * (0.04 + 0.24 * Math.pow(s, 1.35));
        const h = size * (0.06 + 0.54 * s - 0.08 * s * s);
        const wp = M.applyFrame(frame, rad * ca, h, rad * sa);
        const n = M.normalize(wp[0], wp[1], wp[2]);
        const c = k >= segs - 1 ? PAL.anther : PAL.filament;
        builder.push(
          origin[0] + wp[0], origin[1] + wp[1], origin[2] + wp[2],
          n[0], n[1], n[2],
          c[0], c[1], c[2],
          orderStart + 0.12 + 0.06 * s, MAT.STAMEN, st
        );
        // tebalkan kepala sari (anther) sedikit agar tampak jelas saat zoom-in
        if (k === segs) {
          for (let j = -2; j <= 2; j++) {
            const wp2 = M.applyFrame(frame, rad * ca + j * 0.025 * (-sa), h + 0.015 * Math.cos(j), rad * sa + j * 0.025 * ca);
            builder.push(
              origin[0] + wp2[0], origin[1] + wp2[1], origin[2] + wp2[2],
              n[0], n[1], n[2],
              PAL.anther[0], PAL.anther[1], PAL.anther[2],
              orderStart + 0.18, MAT.STAMEN, st + j
            );
          }
        }
      }
    }

    // Putik tengah (pistil)
    for (let k = 0; k <= 12; k++) {
      const s = k / 12;
      const wp = M.applyFrame(frame, 0.0, size * (0.08 + 0.62 * s), 0.0);
      const n = M.normalize(axis[0], axis[1], axis[2]);
      const c = k === 12 ? [232, 224, 152] : PAL.lilyThroat;
      builder.push(origin[0] + wp[0], origin[1] + wp[1], origin[2] + wp[2], n[0], n[1], n[2], c[0], c[1], c[2], orderStart + 0.16, MAT.STAMEN, 0);
    }
  }

  // Kuncup lily ramping (pink kehijauan) di tepi atas buket
  function buildLilyBud(builder, axis, length, spin, orderStart) {
    const frame = M.flowerFrame(axis, spin);
    const origin = domeOrigin(axis, 2.38, 2.04, 2.10);
    const ns = 18, na = 14;
    const pos = new Float32Array(ns * na * 3);
    const col = new Float32Array(ns * na * 3);
    for (let r = 0; r < ns; r++) {
      const s = r / (ns - 1);
      const rad = 0.22 * Math.sin(Math.PI * Math.pow(s, 0.78)) * (1.0 - 0.16 * s);
      for (let c = 0; c < na; c++) {
        const a = (c / na) * M.TAU;
        const rib = 1.0 + 0.10 * Math.cos(a * 3.0);
        const wp = M.applyFrame(frame, rad * rib * Math.cos(a), length * s, rad * rib * Math.sin(a));
        const i = (r * na + c) * 3;
        pos[i] = origin[0] + wp[0];
        pos[i + 1] = origin[1] + wp[1];
        pos[i + 2] = origin[2] + wp[2];
        const cc = M.mixRgb([92, 128, 72], [238, 162, 194], M.smoothstep(0.18, 0.72, s));
        col[i] = cc[0]; col[i + 1] = cc[1]; col[i + 2] = cc[2];
      }
    }
    builder.addGrid(pos, M.computeGridNormals(pos, ns, na), col, ns, na, orderStart, 0.16, MAT.LILY, 0.4);
  }

  // 4. Bunga Mawar (spiral phyllotaxis GOLDEN angle sesuai rumus video referensi)
  function buildRose(builder, axis, size, paletteEntry, spin, lilyDirs, orderStart) {
    const frame = M.flowerFrame(axis, spin);
    const origin = domeOrigin(axis, 2.24, 1.90, 2.12);
    const petals = 17;

    for (let k = 0; k < petals; k++) {
      const q = k / (petals - 1);
      const reach = size * (0.94 + 0.24 * q);
      const span = 1.36 - 0.48 * q;
      const ns = 12;
      const nu = 9;
      const pos = new Float32Array(ns * nu * 3);
      const col = new Float32Array(ns * nu * 3);

      for (let r = 0; r < ns; r++) {
        const s = M.lerp(0.20, 1.0, r / (ns - 1));
        const lean = (4 + 62 * Math.pow(q, 1.15)) * (Math.PI / 180);
        const curl = 0.56 * q * M.smoothstep(0.60, 1.0, s);

        for (let c = 0; c < nu; c++) {
          const u = (c / (nu - 1)) * 2 - 1;
          const edge = 1.0 - 0.20 * Math.pow(Math.abs(u), 2.5);
          const rad = 0.03 + 0.12 * q + reach * s * edge * Math.sin(lean) + 0.08 * curl + 0.025 * u * (1 - 0.4 * q);
          const ht = reach * s * edge * Math.cos(lean) * (1.0 - 0.12 * q) - 0.10 * curl + 0.05 * (1 - q);
          const angle = M.GOLDEN * k + u * span;

          const wp = M.applyFrame(frame, rad * Math.cos(angle), ht, rad * Math.sin(angle));
          const px = origin[0] + wp[0];
          const py = origin[1] + wp[1];
          const pz = origin[2] + wp[2];
          const i = (r * nu + c) * 3;
          pos[i] = px; pos[i + 1] = py; pos[i + 2] = pz;

          // Shading dalam kelopak lebih gelap -> ujung terbuka lebih cerah (tampak spiral mawar!)
          const tone = M.smoothstep(0.02, 1.0, s) * (0.82 + 0.18 * q) + 0.07 * Math.sin(k * 2.1);
          let cc = M.mixRgb(paletteEntry.dark, paletteEntry.light, tone);

          // Sedikit ambient occlusion jika berada tepat di bawah bayangan bunga lily terdekat
          const d = M.normalize(px - DOME_CENTER[0], py - DOME_CENTER[1], pz - DOME_CENTER[2]);
          let maxDot = -1;
          for (let li = 0; li < lilyDirs.length; li++) {
            const ld = M.dot(d[0], d[1], d[2], lilyDirs[li][0], lilyDirs[li][1], lilyDirs[li][2]);
            if (ld > maxDot) maxDot = ld;
          }
          const aoLily = 1.0 - 0.28 * M.smoothstep(Math.cos(0.52), Math.cos(0.18), maxDot);
          const aoOuter = 1.0 - 0.34 * M.smoothstep(0.75, 1.24, rad / size);
          cc[0] *= aoLily * aoOuter;
          cc[1] *= aoLily * aoOuter;
          cc[2] *= aoLily * aoOuter;

          col[i] = cc[0]; col[i + 1] = cc[1]; col[i + 2] = cc[2];
        }
      }

      builder.addGrid(pos, M.computeGridNormals(pos, ns, nu), col, ns, nu, orderStart + q * 0.12, 0.10, MAT.ROSE, k * 0.2);
    }
  }

  // 5. Daun hijau gelap & bayangan inti buket
  function buildLeaves(builder) {
    const leafSpecs = [
      // Lingkaran daun puncak & samping
      [-0.98, 0.34, 0.22, 1.25], [-0.90, 0.68, 0.18, 1.32], [-0.62, 0.88, 0.12, 1.22],
      [-0.28, 0.96, 0.08, 1.28], [0.04, 0.99, 0.08, 1.32], [0.38, 0.94, 0.10, 1.22],
      [0.70, 0.82, 0.15, 1.28], [0.92, 0.56, 0.18, 1.30], [0.98, 0.22, 0.20, 1.22],
      // Daun menyelip di pinggir bawah depan (batasan dengan kertas)
      [-0.86, -0.24, 0.44, 1.15], [0.86, -0.24, 0.44, 1.15],
      [-0.64, -0.52, 0.58, 1.05], [0.64, -0.52, 0.58, 1.05],
      [-0.36, -0.68, 0.64, 0.98], [0.36, -0.68, 0.64, 0.98],
      [-0.02, -0.74, 0.66, 0.92],
      // Daun aksen sela tengah
      [-0.22, 0.54, 0.78, 0.90], [0.22, 0.58, 0.76, 0.88],
      [-0.62, 0.16, 0.74, 0.84], [0.64, 0.12, 0.74, 0.86],
      [-0.78, 0.42, 0.42, 1.05], [0.80, 0.42, 0.42, 1.05],
      [-0.45, 0.06, 0.85, 0.75], [0.46, 0.02, 0.85, 0.75],
      [-0.18, -0.22, 0.92, 0.72], [0.20, -0.22, 0.92, 0.72],
      [-0.95, 0.02, 0.28, 1.12], [0.95, -0.02, 0.28, 1.12]
    ];

    leafSpecs.forEach((sp, idx) => {
      const axis = [sp[0], sp[1], sp[2]];
      const len = sp[3];
      const frame = M.flowerFrame(axis, idx * 0.85);
      const origin = domeOrigin(axis, 2.26, 1.98, 2.02);
      const ns = 16, nu = 8;
      const pos = new Float32Array(ns * nu * 3);
      const col = new Float32Array(ns * nu * 3);

      for (let r = 0; r < ns; r++) {
        const s = r / (ns - 1);
        const w = 0.36 * len * Math.sin(Math.PI * Math.pow(s, 0.76)) * (1.0 - 0.14 * s);
        for (let c = 0; c < nu; c++) {
          const u = (c / (nu - 1)) * 2 - 1;
          const lx = u * w;
          const ly = len * s - 0.24 * len * s * s;
          const lz = 0.11 * u * u * s - 0.14 * s * s;
          const wp = M.applyFrame(frame, lx, ly, lz);
          const i = (r * nu + c) * 3;
          pos[i] = origin[0] + wp[0];
          pos[i + 1] = origin[1] + wp[1];
          pos[i + 2] = origin[2] + wp[2];

          const vein = Math.exp(-Math.pow(u / 0.18, 2));
          let cc = M.mixRgb(PAL.leafDark, PAL.leafLight, 0.25 + 0.58 * s - 0.15 * Math.abs(u));
          cc = M.mixRgb(cc, PAL.leafVein, vein * 0.48 * (1 - 0.3 * s));
          col[i] = cc[0]; col[i + 1] = cc[1]; col[i + 2] = cc[2];
        }
      }
      builder.addGrid(pos, M.computeGridNormals(pos, ns, nu), col, ns, nu, 0.34, 0.28, MAT.LEAF, idx * 0.15);
    });

    // Bola bayangan dalam hijau tua agar sela antar bunga tampak rimbun tanpa bolong hitam
    const rng = M.createRng(40419);
    for (let i = 0; i < 3600; i++) {
      const u = rng();
      const v = rng();
      const theta = u * M.TAU;
      const phi = Math.acos(2 * v - 1);
      const sx = Math.sin(phi) * Math.cos(theta);
      const sy = Math.cos(phi);
      const sz = Math.sin(phi) * Math.sin(theta);
      if (sz < -0.35) continue;
      const rad = 0.88 + rng() * 0.14;
      const px = DOME_CENTER[0] + sx * 2.15 * rad;
      const py = DOME_CENTER[1] + sy * 1.80 * rad;
      const pz = DOME_CENTER[2] + sz * 1.98 * rad;
      const shade = 0.15 + rng() * 0.25;
      const cc = M.mixRgb([10, 22, 12], PAL.leafLight, shade);
      builder.push(px, py, pz, sx, sy, sz, cc[0], cc[1], cc[2], 0.30 + rng() * 0.25, MAT.LEAF, rng() * 6);
    }
  }

  // 6. Klaster Bunga Baby's Breath Putih Kecil
  function buildBabysBreath(builder) {
    const rng = M.createRng(77788);
    const clusters = [
      [-0.58, 0.44, 0.72], [-0.26, 0.68, 0.68], [0.22, 0.66, 0.70],
      [0.62, 0.56, 0.58], [-0.82, 0.22, 0.56], [0.80, 0.14, 0.58],
      [-0.14, 0.08, 0.96], [0.16, 0.06, 0.95], [0.58, -0.14, 0.78],
      [-0.58, -0.16, 0.78], [-0.34, -0.36, 0.82], [0.34, -0.34, 0.84],
      [0.02, -0.38, 0.90], [-0.42, 0.84, 0.34], [0.42, 0.82, 0.34],
      [-0.06, 0.92, 0.38], [0.76, -0.02, 0.62], [-0.76, -0.02, 0.62],
      [0.08, 0.46, 0.88], [-0.28, 0.26, 0.92]
    ];

    clusters.forEach((ax, cIdx) => {
      const base = domeOrigin(ax, 2.52, 2.16, 2.48);
      for (let f = 0; f < 10; f++) {
        const ox = (rng() - 0.5) * 0.48;
        const oy = (rng() - 0.5) * 0.42;
        const oz = (rng() - 0.5) * 0.22;
        const fx = base[0] + ox;
        const fy = base[1] + oy;
        const fz = base[2] + oz;
        const n = M.normalize(ax[0], ax[1], ax[2]);
        // 5 bintik kelopak mungil putih
        for (let p = 0; p < 8; p++) {
          const ang = (p / 8) * M.TAU;
          const pr = p === 0 ? 0.0 : 0.055 + rng() * 0.03;
          const cc = p === 0 ? PAL.breathCore : PAL.breathPetal;
          builder.push(
            fx + Math.cos(ang) * pr,
            fy + Math.sin(ang) * pr,
            fz + 0.02 * (rng() - 0.5),
            n[0], n[1], n[2],
            cc[0], cc[1], cc[2],
            0.66 + (cIdx % 5) * 0.04 + rng() * 0.08, MAT.BREATH, cIdx
          );
        }
      }
    });
  }

  // 7. Kupu-Kupu Blue Morpho (geometri sayap terpisah kiri/kanan agar bisa mengepak 3D!)
  function buildButterflyWings() {
    const leftPts = [];
    const rightPts = [];
    const bodyPts = [];

    function pushWing(arr, side, isFore) {
      const nr = isFore ? 24 : 18;
      const nt = isFore ? 28 : 22;
      for (let ri = 0; ri < nr; ri++) {
        const rf = 0.06 + 0.94 * (ri / (nr - 1));
        for (let ti = 0; ti < nt; ti++) {
          const tf = ti / (nt - 1);
          // Kontur sayap depan & belakang seperti kupu-kupu Blue Morpho asli
          let spanX, spanY, ang;
          if (isFore) {
            ang = M.lerp(-0.18, 1.18, tf);
            const shape = 0.55 + 0.58 * Math.sin(Math.pow(tf, 0.72) * Math.PI) + 0.22 * Math.sin(tf * 3.14);
            spanX = 0.92 * shape;
            spanY = 0.78 * shape;
            const scallop = 1.0 - 0.035 * Math.pow(Math.sin(tf * 5.0 * Math.PI), 2) * M.smoothstep(0.65, 1.0, rf);
            const lx = side * rf * spanX * scallop * Math.cos(ang * 0.58);
            const ly = rf * spanY * scallop * Math.sin(ang * 0.88 + 0.14) + 0.06;
            const lz = -0.04 * rf * rf + 0.02 * Math.sin(tf * 6);
            pushWingColor(arr, lx, ly, lz, rf, tf, true);
          } else {
            ang = M.lerp(-1.28, -0.10, tf);
            const shape = 0.42 + 0.44 * Math.sin(tf * Math.PI);
            spanX = 0.66 * shape;
            spanY = 0.62 * shape;
            const scallop = 1.0 - 0.05 * Math.pow(Math.sin(tf * 4.0 * Math.PI), 2) * M.smoothstep(0.6, 1.0, rf);
            const lx = side * rf * spanX * scallop * Math.cos(ang * 0.62);
            const ly = rf * spanY * scallop * Math.sin(ang * 0.96) - 0.02;
            const lz = -0.06 * rf * rf;
            pushWingColor(arr, lx, ly, lz, rf, tf, false);
          }
        }
      }
    }

    function pushWingColor(arr, lx, ly, lz, rf, tf, isFore) {
      // Gradasi biru elektrik morpho -> pinggiran hitam beludru -> bintik putih
      let r, g, b;
      const borderStart = isFore ? 0.81 : 0.80;
      const isBorder = rf > borderStart || (isFore && tf > 0.92 && rf > 0.42);
      const vein = Math.abs(Math.sin((tf * 9.0 + (isFore ? 0.2 : 0.6)) * Math.PI)) < 0.075 && rf > 0.22;

      if (isBorder) {
        r = 16; g = 24; b = 46;
        // Bintik-bintik putih/cyan khas di tepi sayap hitam
        const dotWave = Math.sin(tf * (isFore ? 18.0 : 14.0)) * Math.sin((rf - 0.88) * 32.0);
        if (dotWave > 0.72 && rf > 0.83 && rf < 0.96) {
          r = 215; g = 248; b = 255;
        }
      } else {
        const inner = M.smoothstep(0.06, 0.78, rf);
        const c1 = [6, 98, 255];      // biru dalam
        const c2 = [18, 212, 255];    // cyan elektrik menyala
        const c3 = [150, 240, 255];   // kilau tengah
        const base = inner < 0.48
          ? M.mixRgb(c3, c2, inner / 0.48)
          : M.mixRgb(c2, c1, (inner - 0.48) / 0.52);
        r = base[0]; g = base[1]; b = base[2];
        if (vein) {
          r *= 0.42; g *= 0.48; b *= 0.65;
        }
      }

      arr.push({ x: lx, y: ly, z: lz, r, g, b });
    }

    pushWing(leftPts, -1, true);
    pushWing(leftPts, -1, false);
    pushWing(rightPts, 1, true);
    pushWing(rightPts, 1, false);

    // Tubuh & antena ramping
    for (let k = 0; k < 22; k++) {
      const s = k / 21;
      const y = M.lerp(-0.34, 0.30, s);
      const rad = 0.036 + 0.024 * Math.sin(s * Math.PI);
      for (let a = 0; a < 5; a++) {
        const ang = (a / 5) * M.TAU;
        bodyPts.push({
          x: Math.cos(ang) * rad,
          y,
          z: Math.sin(ang) * rad * 0.8,
          r: 36, g: 52, b: 84
        });
      }
    }
    [-1, 1].forEach((side) => {
      for (let k = 1; k <= 10; k++) {
        const s = k / 10;
        bodyPts.push({
          x: side * (0.04 + 0.16 * s * s),
          y: 0.30 + 0.32 * s,
          z: 0.06 * s,
          r: 86, g: 168, b: 220
        });
      }
    });

    return { leftPts, rightPts, bodyPts };
  }

  // Bangun seluruh buket satu kali saat halaman dimuat
  app.buildSceneGeometry = function buildSceneGeometry() {
    const builder = createBuilder();

    buildWrapper(builder);
    buildRibbon(builder);
    buildLeaves(builder);

    // 7 bunga lily stargazer utama (posisi menonjol seperti buket yang lebih mewah)
    const lilies = [
      { axis: [0.30, 0.18, 0.93], size: 1.54, spin: 0.38, seed: 1, ord: 0.56 }, // hero kanan-tengah
      { axis: [-0.46, 0.28, 0.84], size: 1.44, spin: 0.88, seed: 2, ord: 0.58 }, // hero kiri-tengah
      { axis: [-0.80, 0.46, 0.48], size: 1.24, spin: 0.20, seed: 3, ord: 0.62 }, // atas kiri
      { axis: [0.82, 0.30, 0.48], size: 1.26, spin: 0.72, seed: 4, ord: 0.62 },  // samping kanan
      { axis: [0.04, 0.78, 0.62], size: 1.20, spin: 0.45, seed: 5, ord: 0.64 },  // puncak tengah
      { axis: [-0.20, 0.62, 0.76], size: 1.12, spin: 1.18, seed: 6, ord: 0.66 }, // lily depan tengah
      { axis: [0.58, 0.58, 0.64], size: 1.08, spin: 0.08, seed: 7, ord: 0.68 }   // lily aksen kanan atas
    ];
    const lilyDirs = lilies.map((l) => M.normalize(l.axis[0], l.axis[1], l.axis[2]));
    lilies.forEach((l) => buildLily(builder, l.axis, l.size, l.spin, l.seed, l.ord));

    // 3 kuncup lily manis di sisi atas dan tengah
    buildLilyBud(builder, [-0.56, 0.80, 0.24], 1.15, 0.4, 0.66);
    buildLilyBud(builder, [0.58, 0.78, 0.22], 1.10, 1.1, 0.66);
    buildLilyBud(builder, [-0.04, 0.92, 0.18], 0.96, 1.75, 0.68);

    // 18 bunga mawar padat mengisi seluruh kubah buket
    const roseSpecs = [
      [0.00, -0.22, 0.98, 0.76], [-0.46, -0.26, 0.85, 0.74], [0.50, -0.24, 0.83, 0.78],
      [-0.08, 0.34, 0.93, 0.72], [0.76, -0.06, 0.65, 0.76], [-0.80, -0.02, 0.60, 0.74],
      [-0.36, 0.70, 0.60, 0.78], [0.44, 0.68, 0.58, 0.76], [0.02, -0.52, 0.85, 0.78],
      [-0.40, -0.50, 0.76, 0.76], [0.44, -0.46, 0.77, 0.78], [0.68, 0.52, 0.52, 0.72],
      [-0.72, 0.54, 0.42, 0.74], [0.00, 0.94, 0.34, 0.72], [0.92, 0.08, 0.38, 0.72],
      [-0.92, 0.14, 0.36, 0.70], [0.22, -0.64, 0.73, 0.72], [-0.20, -0.64, 0.74, 0.72]
    ];
    roseSpecs.forEach((rs, idx) => {
      const pal = PAL.roses[idx % PAL.roses.length];
      buildRose(builder, [rs[0], rs[1], rs[2]], rs[3], pal, idx * 1.15, lilyDirs, 0.42 + (idx % 6) * 0.03);
    });

    buildBabysBreath(builder);

    const bouquet = builder.finalize();
    const butterfly = buildButterflyWings();
    return { bouquet, butterfly };
  };
})(window.BouquetApp);
