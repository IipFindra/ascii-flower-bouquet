/**
 * renderer.js — Mesin Render 3D ASCII dengan Glyph Bitmap & Z-Buffer
 *
 * Merender ribuan karakter ASCII berwarna langsung ke buffer ImageData Uint32
 * sehingga tetap tajam & mulus 60 FPS saat zoom-in hingga >2x pada bunga lily.
 */
(function (app) {
  const M = app.Math3D;
  const CFG = app.CONFIG;

  class AsciiRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d", { alpha: false });

      this.cols = CFG.grid.cols;
      this.rows = CFG.grid.rows;
      this.cellW = CFG.grid.cellW;
      this.cellH = CFG.grid.cellH;
      this.ramp = CFG.grid.ramp;
      this.rampLen = this.ramp.length;

      this.width = this.cols * this.cellW;
      this.height = this.rows * this.cellH;
      this.canvas.width = this.width;
      this.canvas.height = this.height;

      // Buffer Z dan atribut sel per karakter
      const totalCells = this.cols * this.rows;
      this.zBuf = new Float32Array(totalCells);
      this.cIdx = new Int16Array(totalCells);
      this.rBuf = new Uint8Array(totalCells);
      this.gBuf = new Uint8Array(totalCells);
      this.bBuf = new Uint8Array(totalCells);

      // Buffer piksel langsung
      this.imageData = this.ctx.createImageData(this.width, this.height);
      this.pixels32 = new Uint32Array(this.imageData.data.buffer);

      // Bangun atlas mask alpha untuk setiap karakter ASCII sekali saat startup
      this.glyphs = this.buildGlyphMasks();

      // Partikel kilau jejak kupu-kupu & debu cahaya ambien
      this.trail = [];
      this.ambient = this.createAmbientDust(68);
      this.rng = M.createRng(20261226);
    }

    buildGlyphMasks() {
      const off = document.createElement("canvas");
      off.width = this.cellW;
      off.height = this.cellH;
      const octx = off.getContext("2d", { willReadFrequently: true });
      const masks = [];

      for (let i = 0; i < this.rampLen; i++) {
        octx.clearRect(0, 0, this.cellW, this.cellH);
        octx.fillStyle = "#ffffff";
        octx.font = `bold ${CFG.grid.fontSize}px Consolas, "Cascadia Mono", "Courier New", monospace`;
        octx.textAlign = "center";
        octx.textBaseline = "middle";
        octx.fillText(this.ramp[i], this.cellW * 0.5, this.cellH * 0.54);

        const data = octx.getImageData(0, 0, this.cellW, this.cellH).data;
        const alpha = new Float32Array(this.cellW * this.cellH);
        for (let p = 0; p < alpha.length; p++) {
          // Pertajam kontras karakter kecil agar tampil jernih di latar hitam pekat
          const a = data[p * 4 + 3] / 255.0;
          alpha[p] = i === 0 ? 0 : Math.min(1, Math.pow(a, 0.78) * 1.12);
        }
        masks.push(alpha);
      }
      return masks;
    }

    createAmbientDust(count) {
      const rng = M.createRng(314159);
      const list = [];
      for (let i = 0; i < count; i++) {
        list.push({
          x: (rng() - 0.5) * 9.5,
          y: (rng() - 0.5) * 10.5,
          z: (rng() - 0.5) * 6.0,
          phase: rng() * M.TAU,
          speed: 0.7 + rng() * 1.8,
          isBlue: rng() > 0.62
        });
      }
      return list;
    }

    spawnTrail(bx, by, bz, intensity) {
      const count = intensity > 0.6 ? 5 : 2;
      for (let i = 0; i < count; i++) {
        const pick = this.rng();
        let r = 255, g = 240, b = 248;
        if (pick < 0.55) { r = 64; g = 224; b = 255; }       // biru cyan berkilau
        else if (pick < 0.80) { r = 255; g = 186; b = 216; } // pink pastel lembut
        this.trail.push({
          x: bx + (this.rng() - 0.5) * 0.95,
          y: by + (this.rng() - 0.5) * 0.55,
          z: bz + (this.rng() - 0.5) * 0.45,
          vx: (this.rng() - 0.5) * 0.42 - 0.14,
          vy: -0.18 - this.rng() * 0.45,
          vz: (this.rng() - 0.5) * 0.25,
          life: 1.0,
          decay: 0.48 + this.rng() * 0.62,
          r, g, b
        });
      }
      if (this.trail.length > 360) {
        this.trail.splice(0, this.trail.length - 360);
      }
    }

    updateTrail(dt) {
      for (let i = this.trail.length - 1; i >= 0; i--) {
        const p = this.trail[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.life -= p.decay * dt;
        if (p.life <= 0) {
          this.trail.splice(i, 1);
        }
      }
    }

    writeCell(col, row, z, glyphIdx, r, g, b) {
      if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) return;
      const idx = row * this.cols + col;
      if (z <= this.zBuf[idx]) return;
      this.zBuf[idx] = z;
      this.cIdx[idx] = glyphIdx;
      this.rBuf[idx] = r > 255 ? 255 : r < 0 ? 0 : r | 0;
      this.gBuf[idx] = g > 255 ? 255 : g < 0 ? 0 : g | 0;
      this.bBuf[idx] = b > 255 ? 255 : b < 0 ? 0 : b | 0;
    }

    render(scene, state, dt) {
      const cols = this.cols;
      const rows = this.rows;

      // Bersihkan Z-buffer & indeks sel
      this.zBuf.fill(-1e9);
      this.cIdx.fill(-1);

      const { bouquet, butterfly } = scene;
      const yaw = state.camYaw;
      const pitch = state.camPitch;
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const cp = Math.cos(pitch), sp = Math.sin(pitch);

      const tx = state.targetX;
      const ty = state.targetY;
      const tz = state.targetZ;

      const camDist = 13.8;
      // Skala dasar agar buket mengisi ~86% tinggi viewport pada zoom 1.0
      const baseScale = (rows * 0.088) * state.zoom;
      const aspectX = this.cellH / this.cellW; // kompensasi rasio sel agar bunga tetap bulat proporsional
      const halfC = cols * 0.5;
      const halfR = rows * 0.50;

      // Arah cahaya utama (kiri atas depan) dan fill (kanan atas)
      const lx1 = -0.34, ly1 = 0.62, lz1 = 0.71;
      const lx2 = 0.72, ly2 = 0.36, lz2 = 0.59;

      const assembleProg = state.assembleProgress; // 0..1+
      const time = state.time;
      const splatLarge = state.zoom > 1.38;
      const swayAmt = CFG.motion.swayAmount;
      const swayAngle = Math.sin(time * CFG.motion.swaySpeed) * swayAmt;

      // 1. Proyeksikan point cloud buket bunga
      const nPts = bouquet.count;
      const px = bouquet.px, py = bouquet.py, pz = bouquet.pz;
      const nx = bouquet.nx, ny = bouquet.ny, nz = bouquet.nz;
      const cr = bouquet.cr, cg = bouquet.cg, cb = bouquet.cb;
      const ord = bouquet.order, mat = bouquet.mat, ph = bouquet.phase;
      const sxArr = bouquet.sx, syArr = bouquet.sy, szArr = bouquet.sz;

      for (let i = 0; i < nPts; i++) {
        // Kemunculan bertahap berbasis particle scatter
        const pOrder = ord[i];
        const appear = (assembleProg - pOrder * 0.85) / 0.28;
        if (appear <= 0) continue;

        let wx = px[i];
        let wy = py[i];
        let wz = pz[i];

        // Gerakan bernapas lembut di bagian atas bunga
        const swayFactor = wy > -2.0 ? (wy + 2.0) * 0.14 : 0;
        if (swayFactor > 0) {
          wx += swayAngle * swayFactor + Math.sin(time * 1.1 + ph[i]) * 0.012 * swayFactor;
          wz += Math.cos(time * 0.85 + ph[i]) * 0.01 * swayFactor;
        }

        let scatter = 0;
        let sparkBoost = 0;
        if (appear < 1.0) {
          const e = 1.0 - M.easeOutCubic(appear);
          scatter = e;
          wx += sxArr[i] * e * 1.9;
          wy += syArr[i] * e * 1.5;
          wz += szArr[i] * e * 1.6;
          sparkBoost = e * 0.45;
        }

        // Transformasi kamera (geser target + rotasi yaw/pitch)
        const dx = wx - tx;
        const dy = wy - ty;
        const dz = wz - tz;

        const rx = dx * cy - dz * sy;
        const rz1 = dx * sy + dz * cy;
        const ry = dy * cp - rz1 * sp;
        const rz = dy * sp + rz1 * cp;

        const depth = camDist - rz;
        if (depth <= 1.2) continue;

        const persp = camDist / depth;
        const scX = halfC + rx * persp * baseScale * aspectX;
        const scY = halfR - ry * persp * baseScale;
        const ic = scX | 0;
        const ir = scY | 0;
        if (ic < -1 || ic > cols || ir < -1 || ir > rows) continue;

        // Rotasi normal untuk pencahayaan 3D double-sided
        let rnx = nx[i] * cy - nz[i] * sy;
        const rnz1 = nx[i] * sy + nz[i] * cy;
        let rny = ny[i] * cp - rnz1 * sp;
        let rnz = ny[i] * sp + rnz1 * cp;
        if (rnz < 0) { rnx = -rnx; rny = -rny; rnz = -rnz; }

        const d1 = rnx * lx1 + rny * ly1 + rnz * lz1;
        const d2 = rnx * lx2 + rny * ly2 + rnz * lz2;
        const matType = mat[i];
        const isRibbon = matType === 1;
        const isLily = matType === 3;
        const isStamen = matType === 6;

        let lum = 0.34 + 0.56 * Math.max(0, d1) + 0.24 * Math.max(0, d2);
        if (isRibbon || isLily) {
          lum += 0.18 * Math.pow(Math.max(0, rnz), 10);
        }
        if (isStamen) {
          lum = Math.max(lum, 0.78);
        }
        // Kedalaman halus agar bagian depan lily menonjol dari latar
        const depthDim = M.clamp(0.76 + (rz + 3.2) * 0.068, 0.62, 1.12);
        lum = M.clamp(lum * depthDim + sparkBoost, 0.12, 1.0);

        let rCol = cr[i] * (0.42 + 0.70 * lum);
        let gCol = cg[i] * (0.42 + 0.70 * lum);
        let bCol = cb[i] * (0.42 + 0.70 * lum);

        // Kilau partikel putih-biru sebentar saat mendarat membentuk bunga
        if (scatter > 0.18) {
          const glow = scatter * 0.65;
          rCol = M.lerp(rCol, 225, glow);
          gCol = M.lerp(gCol, 232, glow);
          bCol = M.lerp(bCol, 255, glow);
        }

        let gIdx = Math.min(this.rampLen - 1, Math.max(1, Math.floor(lum * (this.rampLen - 1))));
        if (scatter > 0.35 && gIdx > 5) gIdx = 2 + ((i * 7) % 4);

        this.writeCell(ic, ir, rz, gIdx, rCol, gCol, bCol);

        // Saat kamera zoom-in, tambahkan tetangga kecil agar kelopak tetap padat tanpa lubang hitam
        if (splatLarge && scatter < 0.05 && matType !== 5) {
          const zBias = rz - 0.015;
          this.writeCell(ic + 1, ir, zBias, gIdx, rCol * 0.96, gCol * 0.96, bCol * 0.96);
          if (state.zoom > 1.80) {
            this.writeCell(ic, ir + 1, zBias, gIdx, rCol * 0.96, gCol * 0.96, bCol * 0.96);
          }
        }
      }

      // 2. Render Kupu-Kupu Blue Morpho yang mengepak & melayang
      const butterflies = state.butterflies || [state.butterfly];
      for (const bf of butterflies) {
        if (!bf.visible) continue;
        const flap = Math.sin(time * bf.flapSpeed) * 0.92;
        const cF = Math.cos(flap), sF = Math.sin(flap);
        const tiltY = Math.cos(bf.heading) * 0.25;
        const ct = Math.cos(bf.pitch), st = Math.sin(bf.pitch);
        const ch = Math.cos(bf.heading), sh = Math.sin(bf.heading);

        const drawBfPoint = (lx, ly, lz, crv, cgv, cbv, wingSide) => {
          let x1 = lx, y1 = ly, z1 = lz;
          if (wingSide !== 0) {
            const ang = wingSide * flap;
            const ca = Math.cos(ang), sa = Math.sin(ang);
            x1 = lx * ca;
            z1 = lx * sa + lz;
          }
          const x2 = x1 * bf.scale;
          const y2 = y1 * bf.scale;
          const z2 = z1 * bf.scale;

          const yr = y2 * ct - z2 * st;
          const zr0 = y2 * st + z2 * ct;
          const xr = x2 * ch - zr0 * sh + tiltY * y2 * 0.15;
          const zr = x2 * sh + zr0 * ch;

          const wx = bf.x + xr;
          const wy = bf.y + yr;
          const wz = bf.z + zr;

          const dx = wx - tx, dy = wy - ty, dz = wz - tz;
          const rx = dx * cy - dz * sy;
          const rz1 = dx * sy + dz * cy;
          const ry = dy * cp - rz1 * sp;
          const rz = dy * sp + rz1 * cp;
          const depth = camDist - rz;
          if (depth <= 1.0) return;

          const persp = camDist / depth;
          const ic = (halfC + rx * persp * baseScale * aspectX) | 0;
          const ir = (halfR - ry * persp * baseScale) | 0;
          const sheen = 0.88 + 0.25 * Math.abs(cF) + 0.12 * Math.sin(sF * 2.0);
          const gIdx = crv > 180 ? this.rampLen - 1 : crv < 35 ? 10 : Math.min(this.rampLen - 1, 11 + ((ic + ir) & 1));
          this.writeCell(ic, ir, rz + 0.08, gIdx, crv * sheen, cgv * sheen, cbv * sheen);
          if (splatLarge) {
            this.writeCell(ic + 1, ir, rz + 0.06, gIdx, crv * sheen * 0.9, cgv * sheen * 0.9, cbv * sheen * 0.9);
          }
        };

        for (let i = 0; i < butterfly.leftPts.length; i++) {
          const p = butterfly.leftPts[i];
          drawBfPoint(p.x, p.y, p.z, p.r, p.g, p.b, -1);
        }
        for (let i = 0; i < butterfly.rightPts.length; i++) {
          const p = butterfly.rightPts[i];
          drawBfPoint(p.x, p.y, p.z, p.r, p.g, p.b, 1);
        }
        for (let i = 0; i < butterfly.bodyPts.length; i++) {
          const p = butterfly.bodyPts[i];
          drawBfPoint(p.x, p.y, p.z, p.r, p.g, p.b, 0);
        }

        if (dt > 0 && state.spawnTrail && bf === butterflies[0]) {
          this.spawnTrail(bf.x, bf.y, bf.z, bf.speedNorm);
        }
      }

      // 3. Jejak partikel kilau kupu-kupu
      this.updateTrail(dt);
      for (let i = 0; i < this.trail.length; i++) {
        const p = this.trail[i];
        const dx = p.x - tx, dy = p.y - ty, dz = p.z - tz;
        const rx = dx * cy - dz * sy;
        const rz1 = dx * sy + dz * cy;
        const ry = dy * cp - rz1 * sp;
        const rz = dy * sp + rz1 * cp;
        const depth = camDist - rz;
        if (depth <= 1.0) continue;
        const persp = camDist / depth;
        const ic = (halfC + rx * persp * baseScale * aspectX) | 0;
        const ir = (halfR - ry * persp * baseScale) | 0;
        const alpha = M.clamp(p.life, 0, 1);
        const gIdx = alpha > 0.65 ? 8 : alpha > 0.35 ? 4 : 2;
        this.writeCell(ic, ir, rz + 0.04, gIdx, p.r * alpha, p.g * alpha, p.b * alpha);
      }

      // 4. Debu cahaya ambien halus di ruang hitam
      for (let i = 0; i < this.ambient.length; i++) {
        const d = this.ambient[i];
        const tw = 0.5 + 0.5 * Math.sin(time * d.speed + d.phase);
        if (tw < 0.65) continue;
        const dx = d.x - tx, dy = d.y - ty, dz = d.z - tz;
        const rx = dx * cy - dz * sy;
        const rz1 = dx * sy + dz * cy;
        const ry = dy * cp - rz1 * sp;
        const rz = dy * sp + rz1 * cp;
        const depth = camDist - rz;
        if (depth <= 1.0) continue;
        const persp = camDist / depth;
        const ic = (halfC + rx * persp * baseScale * aspectX) | 0;
        const ir = (halfR - ry * persp * baseScale) | 0;
        const lum = (tw - 0.65) / 0.35;
        const rC = d.isBlue ? 120 * lum : 240 * lum;
        const gC = d.isBlue ? 210 * lum : 200 * lum;
        const bC = d.isBlue ? 255 * lum : 220 * lum;
        this.writeCell(ic, ir, rz - 4.0, lum > 0.6 ? 5 : 1, rC, gC, bC);
      }

      // 5. Blit semua sel karakter ke buffer Uint32 ImageData (super cepat!)
      const p32 = this.pixels32;
      p32.fill(0xff000000); // latar hitam pekat (alpha=255, RGB=0)

      const cw = this.cellW;
      const ch = this.cellH;
      const width = this.width;
      const glyphs = this.glyphs;

      for (let row = 0; row < rows; row++) {
        const rowBaseCell = row * cols;
        const py0 = row * ch;
        for (let col = 0; col < cols; col++) {
          const ci = rowBaseCell + col;
          const gIdx = this.cIdx[ci];
          if (gIdx <= 0) continue;
          const mask = glyphs[gIdx];
          const rv = this.rBuf[ci];
          const gv = this.gBuf[ci];
          const bv = this.bBuf[ci];
          const px0 = col * cw;

          for (let my = 0; my < ch; my++) {
            const pRow = (py0 + my) * width + px0;
            const mRow = my * cw;
            for (let mx = 0; mx < cw; mx++) {
              const a = mask[mRow + mx];
              if (a <= 0.04) continue;
              const rr = (rv * a) | 0;
              const gg = (gv * a) | 0;
              const bb = (bv * a) | 0;
              // Format little-endian ABGR untuk ImageData Uint32Array
              p32[pRow + mx] = (255 << 24) | (bb << 16) | (gg << 8) | rr;
            }
          }
        }
      }

      this.ctx.putImageData(this.imageData, 0, 0);
    }
  }

  app.AsciiRenderer = AsciiRenderer;
})(window.BouquetApp);
