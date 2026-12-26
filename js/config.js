/**
 * config.js — Pusat Pengaturan Buket Bunga ASCII
 * Edit nilai di bawah ini jika ingin mengganti teks, kecepatan, atau warna.
 */
window.BouquetApp = window.BouquetApp || {};

window.BouquetApp.CONFIG = {
  // Teks kecil di pojok kiri bawah kanvas (kosongkan "" jika tidak ingin teks)
  signatureText: "",

  // Tampilkan panel kode sumber di bagian bawah saat pertama dibuka
  showCodePanel: true,

  // Aktifkan animasi kamera otomatis (assembly -> zoom in lily -> zoom out)
  autoZoom: true,

  // Ulangi seluruh siklus animasi secara otomatis setelah selesai
  autoLoopCycle: true,

  // Durasi tiap fase (detik)
  timeline: {
    assembleStart: 0.35,   // mulai munculnya partikel kertas bawah
    assembleEnd: 7.50,     // buket selesai terbentuk penuh
    zoomInStart: 9.75,     // mulai zoom ke bunga lily
    zoomInEnd: 16.10,      // puncak zoom detail lily & mawar
    holdZoomEnd: 21.40,    // tahan zoom sambil pan halus
    zoomOutEnd: 27.75,     // kembali ke tampilan buket penuh
    cycleEnd: 30.00        // loop lembut berikutnya setelah tepat 30 detik
  },

  // Pengaturan grid ASCII internal (semakin tinggi = semakin tajam)
  grid: {
    cols: 136,
    rows: 142,
    cellW: 8,
    cellH: 10,
    fontSize: 11,
    ramp: " .,'-:;~=+*x#%@"
  },

  // Kecepatan ayunan halus bunga & kepakan kupu-kupu
  motion: {
    swaySpeed: 0.65,
    swayAmount: 0.032,
    flapFastSpeed: 15.0,
    flapCalmSpeed: 8.2
  },

  // Palet warna utama (RGB 0..255)
  palette: {
    paperDark:  [146, 86, 108],
    paperLight: [242, 188, 206],
    paperRim:   [255, 226, 234],
    paperInner: [216, 148, 170],

    ribbonDark:  [172, 118, 134],
    ribbonLight: [250, 218, 228],

    lilyCenter:  [212, 52, 122],
    lilyMid:     [238, 128, 176],
    lilyEdge:    [255, 240, 246],
    lilyThroat:  [176, 198, 108],
    lilySpot:    [118, 16, 56],
    anther:      [196, 88, 34],
    filament:    [228, 234, 204],

    leafDark:    [20, 46, 22],
    leafLight:   [72, 126, 58],
    leafVein:    [104, 158, 82],

    breathCore:  [210, 218, 208],
    breathPetal: [250, 248, 246],

    // Variasi warna mawar romantis (dusty pink, mauve, champagne cream)
    roses: [
      { dark: [110, 42, 62],  light: [218, 136, 158] },
      { dark: [128, 54, 72],  light: [232, 164, 178] },
      { dark: [118, 78, 70],  light: [224, 190, 178] },
      { dark: [92, 32, 52],   light: [192, 106, 132] },
      { dark: [132, 68, 76],  light: [236, 182, 186] }
    ]
  }
};
