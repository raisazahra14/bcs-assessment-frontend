# BCS Assessment — Frontend Portal

Portal asesmen psikotes digital **PT Buana Centra Swakarsa (BCS)**

## Tech Stack

- **Framework:** SvelteKit 2 + Svelte 5 (Runes)
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`, Light & Dark Mode via `.dark`)
- **Typography & Icons:** Plus Jakarta Sans, Source Code Pro, Material Symbols Outlined
- **Language & Quality:** TypeScript (`strict: true`), `svelte-check`, Vitest
- **Build & Runtime:** Vite 8 + `@sveltejs/adapter-node`

## Daftar Route Utama

> **Alur Masuk Asesmen:** Saat membuka `http://localhost:5175/`, sistem otomatis mengarahkan peserta ke `/panduan` terlebih dahulu. Setelah membaca kedua tab panduan, mencentang persetujuan, dan klik **Setuju dan Lanjutkan**, peserta diarahkan ke halaman `/login`. Setelah berhasil login, peserta masuk ke **Dashboard / Beranda Asesmen** (`/`).

- `/` — **Dashboard Asesmen Peserta** (Step 1 Verifikasi Data Diri dengan validasi field, Step 2 Paket Soal dinamis sesuai akun login, Step 3 Pengiriman Hasil + modal bukti resi dengan Salin & Cetak)
- `/panduan` — **Panduan & Persetujuan** (Tab Peringatan UU ITE & Hak Cipta, Tab Panduan Akun & Sistem dengan navigasi keyboard ARIA, serta persetujuan wajib)
- `/login` — **Login Peserta** (Username, Password dengan toggle visibility, Captcha SVG acak 6-digit + refresh, pembatasan 5× percobaan gagal, serta helper akun demo per kategori peserta)
- `/tes/kraepelin` — **Performance / Tes Koran** (Antrean 3 kolom bergeser `Review - Aktif - Next`, 50×28 digit `1–9`, Keyboard + Numpad sticky + Fullscreen; timer berjalan tersembunyi di latar belakang dan tetap berlanjut akurat saat reload)
- `/tes/papi` — **Personality / PAPI Kostick** (90 pasang pernyataan forced-choice + drawer navigator 90 nomor + shortcut keyboard; tanpa batas waktu)
- `/tes/cfit` — **Cognitive / CFIT Skala 3A** (4 Subtes berurutan: Deret, Klasifikasi pilih-2 dengan indikator status lengkap/sebagian, Matriks Pola, Topologi Titik — 50 puzzle + contoh pemanasan terpisah; perpindahan subtes otomatis di latar belakang)
- `/tes/tiu` — **Cognitive / TIU 5** (Contoh pemanasan terpisah + 25 soal analogi gambar + grid 25 nomor + dukungan `VisualStimulus` SVG/imageUrl; timer berjalan tersembunyi di latar belakang)
- `/tes/tbc` — **Tes Bidang & Kompetensi (TBC\*, kode T005)** (10 soal kompetensi operasional logistik, WMS, dan K3/HSE; timer berjalan tersembunyi di latar belakang)

## Arsitektur & Kesiapan Backend

- **Service Adapter:** Seluruh panggilan auth, pengambilan paket soal (tanpa kunci jawaban), dan pengiriman jawaban terpusat di [`src/lib/services/assessmentApi.ts`](./src/lib/services/assessmentApi.ts).
- **Komponen Stimulus Fleksibel:** [`src/lib/components/VisualStimulus.svelte`](./src/lib/components/VisualStimulus.svelte) mendukung baik inline SVG tersanitasi (`SafeSvg`) maupun `imageUrl` dari server/CDN backend.
- **Kontrak Integrasi Backend:** Daftar endpoint, skema DTO, format payload jawaban, dan standar integrasi backend didokumentasikan pada [GitHub Issues](https://github.com/raisazahra14/bcs-assessment-frontend/issues).
- **Dokumentasi Penyelarasan Desain:** Lihat [`DESIGN_ALIGNMENT.md`](./DESIGN_ALIGNMENT.md).

## Menjalankan di VS Code

1. Buka folder `D:\Frontend assesment` di **VS Code** (`File -> Open Folder...` atau `code .`).
2. Install ekstensi yang direkomendasikan di `.vscode/extensions.json`:
   - **Svelte for VS Code** (`svelte.svelte-vscode`)
   - **Tailwind CSS IntelliSense** (`bradlc.vscode-tailwindcss`)
3. Buka terminal VS Code dan jalankan:

```bash
# Install dependencies (jika belum)
npm install

# Jalankan server pengembangan (port 5175)
npm run dev

# Cek tipe TypeScript & Svelte
npm run check

# Jalankan unit test
npm test

# Build produksi
npm run build
```
