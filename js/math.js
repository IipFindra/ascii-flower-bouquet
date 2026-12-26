/**
 * math.js — Utilitas Matematika 3D, Noise Deterministik & Warna
 */
(function (app) {
  const TAU = Math.PI * 2;
  const GOLDEN = Math.PI * (3 - Math.sqrt(5));

  function clamp(x, min, max) {
    return x < min ? min : x > max ? max : x;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / ((e1 - e0) || 1e-9), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function easeInOutCubic(t) {
    t = clamp(t, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function easeOutCubic(t) {
    t = clamp(t, 0, 1);
    return 1 - Math.pow(1 - t, 3);
  }

  function normalize(x, y, z) {
    const len = Math.hypot(x, y, z) || 1e-9;
    return [x / len, y / len, z / len];
  }

  function cross(ax, ay, az, bx, by, bz) {
    return [
      ay * bz - az * by,
      az * bx - ax * bz,
      ax * by - ay * bx
    ];
  }

  function dot(ax, ay, az, bx, by, bz) {
    return ax * bx + ay * by + az * bz;
  }

  // Membuat basis ortonormal 3x3 (rows: X, Y=axis, Z)
  function flowerFrame(axis, spin) {
    const a = normalize(axis[0], axis[1], axis[2]);
    const ref = Math.abs(a[1]) > 0.92 ? [0, 0, 1] : [0, 1, 0];
    let x = cross(ref[0], ref[1], ref[2], a[0], a[1], a[2]);
    x = normalize(x[0], x[1], x[2]);
    const z = normalize(...cross(a[0], a[1], a[2], x[0], x[1], x[2]));
    const c = Math.cos(spin || 0);
    const s = Math.sin(spin || 0);
    return {
      rx: [x[0] * c + z[0] * s, x[1] * c + z[1] * s, x[2] * c + z[2] * s],
      ry: a,
      rz: [-x[0] * s + z[0] * c, -x[1] * s + z[1] * c, -x[2] * s + z[2] * c]
    };
  }

  function applyFrame(frame, lx, ly, lz) {
    return [
      lx * frame.rx[0] + ly * frame.ry[0] + lz * frame.rz[0],
      lx * frame.rx[1] + ly * frame.ry[1] + lz * frame.rz[1],
      lx * frame.rx[2] + ly * frame.ry[2] + lz * frame.rz[2]
    ];
  }

  function mixRgb(c1, c2, t) {
    const k = clamp(t, 0, 1);
    return [
      c1[0] + (c2[0] - c1[0]) * k,
      c1[1] + (c2[1] - c1[1]) * k,
      c1[2] + (c2[2] - c1[2]) * k
    ];
  }

  // PRNG deterministik (Mulberry32) agar bentuk bunga konsisten setiap reload
  function createRng(seed) {
    let a = seed >>> 0;
    return function rand() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Hash sederhana untuk pola bintik kelopak lily
  function hash2(i, j, seed) {
    let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed || 1, 1442695041);
    n = (n ^ (n >>> 13)) >>> 0;
    n = Math.imul(n, 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  // Menghitung normal permukaan dari grid titik 3D (ny x nx)
  function computeGridNormals(pos, ny, nx) {
    const nrm = new Float32Array(ny * nx * 3);
    for (let r = 0; r < ny; r++) {
      const r0 = r > 0 ? r - 1 : r;
      const r1 = r < ny - 1 ? r + 1 : r;
      for (let c = 0; c < nx; c++) {
        const c0 = c > 0 ? c - 1 : c;
        const c1 = c < nx - 1 ? c + 1 : c;

        const iU0 = (r * nx + c0) * 3;
        const iU1 = (r * nx + c1) * 3;
        const ux = pos[iU1] - pos[iU0];
        const uy = pos[iU1 + 1] - pos[iU0 + 1];
        const uz = pos[iU1 + 2] - pos[iU0 + 2];

        const iV0 = (r0 * nx + c) * 3;
        const iV1 = (r1 * nx + c) * 3;
        const vx = pos[iV1] - pos[iV0];
        const vy = pos[iV1 + 1] - pos[iV0 + 1];
        const vz = pos[iV1 + 2] - pos[iV0 + 2];

        const nxv = vy * uz - vz * uy;
        const nyv = vz * ux - vx * uz;
        const nzv = vx * uy - vy * ux;
        const len = Math.hypot(nxv, nyv, nzv) || 1;
        const o = (r * nx + c) * 3;
        nrm[o] = nxv / len;
        nrm[o + 1] = nyv / len;
        nrm[o + 2] = nzv / len;
      }
    }
    return nrm;
  }

  app.Math3D = {
    TAU,
    GOLDEN,
    clamp,
    lerp,
    smoothstep,
    easeInOutCubic,
    easeOutCubic,
    normalize,
    cross,
    dot,
    flowerFrame,
    applyFrame,
    mixRgb,
    createRng,
    hash2,
    computeGridNormals
  };
})(window.BouquetApp);
