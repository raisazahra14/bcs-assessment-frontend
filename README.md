# BCS Assessment — Frontend Portal

Portal asesmen psikotes dan seleksi karir **PT Buana Centra Swakarsa (BCS)** yang dibangun dari prototype Google Stitch dan diselaraskan 100% dengan **tech stack** dan **design tone** dari [`bcs-academy-frontend`](https://github.com/raisazahra14/bcs-academy-frontend).

## Tech Stack

- **Framework:** SvelteKit 2 + Svelte 5 (Runes)
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`, Light & Dark Mode via `.dark`)
- **Typography & Icons:** Plus Jakarta Sans, Source Code Pro, Material Symbols Outlined
- **Language & Quality:** TypeScript (`strict: true`), `svelte-check`
- **Build & Runtime:** Vite 8 + `@sveltejs/adapter-node`

## Daftar Route Utama

> **Alur Masuk Asesmen:** Saat pertama kali membuka `http://localhost:5175/`, sistem otomatis mengarahkan peserta ke `/panduan` terlebih dahulu. Setelah mencentang persetujuan dan klik **Setuju dan Lanjutkan**, peserta masuk ke **Beranda / Dashboard Asesmen** (`/`).

- `/` — **Dashboard Asesmen Peserta** (Switcher kategori `Karyawan` / `Kandidat — Karyawan` / `Kandidat — Magang`, Step 1 Verifikasi Data Diri, Step 2 Paket Soal, Step 3 Scoring & Pengiriman Hasil)
- `/panduan` — **Panduan & Persetujuan** (Tab Peringatan UU ITE, Kesiapan Perangkat & Akun, Tata Tertib, Persetujuan)
- `/login` — **Login Peserta** (Username, Password, Verifikasi Captcha 6-digit + helper demo)
- `/career` — **BCS Career Portal** (Pencarian & filter 6 lowongan + Quick Apply modal + profil perusahaan)
- `/tes/kraepelin` — **Test Kraepelin / Tes Koran** (Mode 3 Kolom/Sesi & Mode 50 Kolom Penuh, 50×28 digit asli, Keyboard + Numpad + Fullscreen)
- `/tes/papi` — **Test Psikologi PAPI Kostick** (90 pasang pernyataan forced-choice + timer 25 menit + navigator)
- `/tes/cfit` — **Test CFIT Skala 3** (4 Subtes: Deret, Klasifikasi pilih-2, Matriks Pola, Topologi Titik — 50 puzzle SVG)
- `/tes/tiu` — **Test Intelegensi Umum (TIU 5)** (25 soal analogi gambar SVG + timer 7 menit + grid 25 nomor)
- `/tes/tbc` — **Tes Bidang & Kompetensi (TBC\*)** (10 soal kompetensi operasional logistik, WMS, dan K3/HSE)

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

# Build produksi
npm run build
```

## Dokumentasi Penyelarasan Desain

Lihat [DESIGN_ALIGNMENT.md](./DESIGN_ALIGNMENT.md) untuk perbandingan rinci token desain, tech stack, serta pemetaan seluruh 17 screen prototype Google Stitch ke arsitektur SvelteKit.
