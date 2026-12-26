# ASCII Flower Bouquet (VS Code Ready)

Proyek animasi **3D ASCII Point-Cloud Buket Bunga** yang dirancang agar langsung rapi dibuka di **Visual Studio Code** dan langsung berjalan mulus di browser tanpa perlu instalasi Python/Node/library tambahan.

## Isi Animasi
- **7 Bunga Lily Stargazer 3D** dengan tepi putih bergelombang, pusat magenta, bintik merah tua khas, tenggorokan hijau lembut, benang sari melengkung, serta 3 kuncup lily.
- **18 Bunga Mawar** (dusty pink, mauve, & champagne-cream) dengan susunan kelopak spiral *golden-angle*.
- **Kertas wrapping berlapis** dengan lipatan sudut ala florist, rok bawah bervolume, serta **pita satin ganda**.
- **Daun hijau gelap** berurat tengah & taburan **baby's breath putih** di sela buket.
- **Kupu-kupu Blue Morpho 3D** berwarna biru elektrik dengan tepian hitam berbintik putih yang mengepakkan sayap sambil menebarkan jejak partikel kilau.
- Dua rasio layar tersedia: **9:16** untuk potret dan **16:9** untuk lanskap.
- **Timeline sinematik**: kupu-kupu masuk → partikel membentuk buket → kamera zoom-in ke detail lily & mawar → zoom-out kembali ke tampilan penuh.
- **Panel kode sumber berjalan** di bagian bawah layar dengan penomoran baris dan pewarnaan sintaks lembut.

## Struktur Folder
```text
ascii-flower-bouquet/
├── .vscode/
│   ├── extensions.json       # Rekomendasi ekstensi Live Server
│   ├── launch.json           # Konfigurasi langsung jalankan ke Chrome / Edge
│   └── settings.json         # Pengaturan tab & format VS Code
├── assets/
│   └── TARUH_LAGU_DISINI.txt # Panduan opsional menambahkan musik .mp3
├── css/
│   └── style.css             # Layout portrait 9:16 gelap & kontrol hover
├── js/
│   ├── config.js             # Pengaturan teks, warna, kecepatan, dan timeline
│   ├── math.js               # Utilitas matematika 3D, normalisasi & warna
│   ├── geometry.js           # Pembentuk geometri 3D seluruh elemen buket
│   ├── renderer.js           # Engine render ASCII bitmap + Z-buffer 60 FPS
│   ├── codePanel.js          # Animasi pengetikan/scrolling panel kode bawah
│   └── main.js               # Pengendali timeline, kamera, mouse & keyboard
├── index.html                # File utama untuk dijalankan
└── README.md                 # Panduan ini
```

## Cara Menjalankan di VS Code
1. **Ekstrak** file `.zip` yang sudah diunduh.
2. Buka **VS Code**, lalu klik **File → Open Folder...** dan pilih folder `ascii-flower-bouquet`.
3. Pilih salah satu cara termudah untuk menjalankan:
   - **Cara 1 (Live Server — direkomendasikan):** Install ekstensi **Live Server** (otomatis direkomendasikan VS Code), klik kanan `index.html` → **Open with Live Server**.
   - **Cara 2 (Tanpa Ekstensi):** Klik dua kali file `index.html` di File Explorer / tekan **F5** di VS Code.

## Kontrol Interaktif
Arahkan mouse ke layar untuk memunculkan tombol kecil di pojok kanan atas, atau gunakan shortcut keyboard:

| Kontrol | Fungsi |
|---|---|
| `Drag mouse` | Putar buket 3D ke kiri/kanan/atas/bawah |
| `Scroll wheel` | Zoom-in / Zoom-out manual |
| `Double-click` / `R` | Reset sudut kamera |
| `Space` | Ulangi animasi dari awal (Replay) |
| `P` | Pause / Play animasi |
| `Z` | Aktifkan / Matikan auto-zoom kamera |
| `C` | Tampilkan / Sembunyikan panel kode bawah |
| `M` | Putar musik (`assets/music.mp3` atau pilih file MP3 dari komputer) |
| `S` | Simpan tangkapan layar PNG |
| `A` | Beralih antara rasio 9:16 dan 16:9 |

## Kustomisasi Cepat
Buka file `js/config.js`:
- **`signatureText`**: isi dengan nama kamu (contoh: `"made with love"`) untuk teks kecil di pojok kiri bawah.
- **`palette`**: ubah warna kertas wrapping, kelopak lily, mawar, maupun daun sesuai selera.
- **`autoZoom` / `showCodePanel`**: ubah ke `false` jika ingin default statis atau layar penuh tanpa panel kode.
- **Musik Latar**: letakkan file MP3 bernama `music.mp3` ke folder `assets/`, lalu tekan tombol **Musik** atau huruf `M`.
