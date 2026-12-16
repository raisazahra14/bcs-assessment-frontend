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
- `/login` — **Login Peserta** (Username, Password dengan toggle visibility, Captcha server/Turnstile 6-digit + refresh, kebijakan batas sesi 2 jam sejak login — Karyawan maks. 3 sesi & Kandidat maks. 1 sesi dengan validasi lockout/kuota diserahkan penuh ke `POST /api/auth/login` pada mode backend — serta helper akun demo saat mode mock)
- `/tes/kraepelin` — **Performance / Tes Koran** (Antrean 3 kolom bergeser `Review - Aktif - Next`, 50×28 digit `1–9`, Keyboard + Numpad sticky + Fullscreen; timer berjalan tersembunyi di latar belakang dan tetap berlanjut akurat saat reload)
- `/tes/papi` — **Personality / PAPI Kostick** (90 pasang pernyataan forced-choice + drawer navigator 90 nomor + shortcut keyboard; tanpa batas waktu)
- `/tes/cfit` — **Cognitive / CFIT Skala 3A** (4 Subtes berurutan: Deret, Klasifikasi pilih-2, Matriks Pola, Topologi Titik — tahap Contoh & Latihan interaktif sebelum masing-masing subtes + 50 puzzle inti; perpindahan subtes otomatis di latar belakang)
- `/tes/tiu` — **Cognitive / TIU 5** (Tahap Contoh & Latihan interaktif sebelum tes inti + 30 soal analogi gambar + grid 30 nomor + dukungan `VisualStimulus` SVG/imageUrl; timer berjalan tersembunyi di latar belakang)
- `/tes/tbc` — **Tes Bidang & Kompetensi (TBC\*, kode T005 — Opsional/Tambahan)** (10 soal kompetensi operasional logistik, WMS, dan K3/HSE; timer berjalan tersembunyi di latar belakang)

## Arsitektur & Kesiapan Backend

- **Service Adapter:** Seluruh panggilan auth, pengambilan paket soal (tanpa kunci jawaban), dan pengiriman jawaban terpusat di [`src/lib/services/assessmentApi.ts`](./src/lib/services/assessmentApi.ts).
- **Komponen Stimulus Fleksibel:** [`src/lib/components/VisualStimulus.svelte`](./src/lib/components/VisualStimulus.svelte) mendukung baik inline SVG tersanitasi (`SafeSvg`) maupun `imageUrl` dari server/CDN backend.
- **Aset Vektor SVG:** Seluruh **363 file SVG** soal inti & latihan (CFIT 3A & TIU 5) di-publish pada [`static/images/`](./static/images/), sedangkan folder sumber PNG mentah tetap disimpan lokal (di-ignore Git).
- **Kontrak Integrasi Backend:** Spesifikasi awal didokumentasikan pada [GitHub Issues Frontend](https://github.com/raisazahra14/bcs-assessment-frontend/issues), dan pelacakan bug/penyesuaian integrasi FE ↔ BE terpusat di [GitHub Issues Backend](https://github.com/it-bcs-tech/bcs-assessment-backend/issues).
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

## Beralih ke Backend Produksi

Saat backend produksi sudah siap, **tidak ada komponen UI maupun routing frontend yang perlu diubah**. Cukup atur environment variable berikut:

1. **Build-time (`VITE_*`)** — dibaca saat `npm run build` (atau `ARG` di [`Dockerfile`](./Dockerfile)):
   - `VITE_USE_MOCK_API=false` — menonaktifkan mock API lokal dan menghapus data demo dari bundle produksi.
   - `VITE_API_BASE_URL=<URL backend produksi>` — diisi jika browser mengakses backend secara langsung; **kosongkan** jika seluruh panggilan `/api/*` diproxy melalui server SvelteKit.
   - `VITE_CAPTCHA_PROVIDER=server` (atau `turnstile` disertai `VITE_TURNSTILE_SITE_KEY`).
2. **Runtime (`adapter-node` / `src/hooks.server.ts`)** — dibaca saat server Node berjalan:
   - `BACKEND_API_URL=<URL backend produksi>` — target proxy `/api/*` dan validasi sesi SSR (`/api/auth/session`) ketika `VITE_API_BASE_URL` dikosongkan.
   - `SESSION_COOKIE_NAME=bcs_session` — nama cookie sesi HTTP-only dari backend.
   - `ORIGIN` *(opsional)* — URL origin publik bila berjalan di balik reverse proxy/load balancer.
