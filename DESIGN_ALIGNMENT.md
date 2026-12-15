# Design & Tech Stack Alignment Report

Dokumen ini merangkum penyelarasan antara **prototype Google Stitch** (`bcs_career_design_system.md` & 17 screen HTML) dengan **tech stack dan design tone** dari repositori acuan **`https://github.com/raisazahra14/bcs-academy-frontend`**.

---

## 1. Perbandingan Tech Stack

| Aspek | Prototype Google Stitch (Asal) | `bcs-academy-frontend` (Acuan) | Implementasi Akhir (`bcs-assessment-frontend`) |
| --- | --- | --- | --- |
| **Framework** | HTML statis + Vanilla JS | **SvelteKit 2 + Svelte 5 (Runes)** | **SvelteKit 2.57 + Svelte 5.55 (Runes)** |
| **Bundler** | Tailwind CDN (`cdn.tailwindcss.com`) | **Vite 8 + `@tailwindcss/vite` v4** | **Vite 8 + `@tailwindcss/vite` v4** |
| **Language** | Inline `<script>` JS | **TypeScript (`strict: true`) + `svelte-check`** | **TypeScript (`strict: true`) + `svelte-check`** |
| **CSS Engine** | Tailwind v3 config object | **Tailwind CSS v4** (`@import "tailwindcss";` + `@custom-variant dark`) | **Tailwind CSS v4** (`@import "tailwindcss";` + `@custom-variant dark`) |
| **Adapter / Deploy** | File HTML terpisah | `@sveltejs/adapter-node` + `Dockerfile` | `@sveltejs/adapter-node` + `Dockerfile` (tanpa DB backend) |
| **State Management** | DOM manipulation + `sessionStorage` terpisah | Svelte 5 `$state` class store (`ThemeState`) | Svelte 5 `$state` store (`ThemeState` + `AssessmentStore` + `sessionStorage` autosave) |

---

## 2. Perbandingan Design Tone & Visual Tokens

| Token / Elemen | Prototype Google Stitch (Asal) | `bcs-academy-frontend` (Acuan) | Implementasi Akhir |
| --- | --- | --- | --- |
| **Color Palette** | Corporate Navy (`#00264D` / `#0B3C6F`) + Safety Orange (`#E86A17` / `#9E4200`) + surface `#F9F9FE` | **Indigo (`indigo-600`, `from-indigo-500 to-purple-600`) + Slate (`slate-50`/`white` di light, `slate-950`/`slate-900` di dark) + Emerald / Amber / Rose** | **100% diselaraskan ke Indigo–Purple–Slate** dengan aksen status Emerald (Selesai), Amber (Berjalan), dan Rose (Peringatan UU ITE / Error). |
| **Theme Mode** | Light-mode only di body (`bg-light-surface`) | **Dual Light & Dark Mode** (`localStorage.theme` + script anti-FOUC + class `.dark` di `<html>`) | **Full Light & Dark Mode** pada seluruh halaman, kartu, form, modal, dan ilustrasi SVG (`currentColor`). |
| **Typography** | Wix Madefor Display + Instrument Sans + Source Code Pro | **Plus Jakarta Sans** (`400–900`) + Material Symbols Outlined | **Plus Jakarta Sans** (`400–900`) untuk UI & heading + **Source Code Pro** (`font-mono` + `tabular-nums`) untuk kode kandidat, navigasi soal, & grid angka Kraepelin. |
| **Navigation Shell** | Solid Navy header + footer per file HTML | **Sticky glassmorphic topbar** (`bg-white/90 dark:bg-slate-900/90 backdrop-blur-md`) + pill nav desktop + **Mobile Bottom Nav** | **Sticky glassmorphic topbar** + pill nav desktop + **Mobile Bottom Nav** (otomatis disembunyikan di `/login` dan halaman fokus tes `/tes/*` agar tidak mengganggu pengerjaan). |
| **Radius & Depth** | `rounded-lg` (16px), `rounded-full` button, flat border | **`rounded-3xl` cards, `rounded-2xl` buttons/inputs, subtle shadows & gradients** | **`rounded-3xl` cards, `rounded-2xl` controls/inputs**, `rounded-xl` tile navigator, sesuai konsistensi `bcs-academy-frontend`. |

---

## 3. Pemetaan 17 Screen Stitch ke Route SvelteKit

| Screen Prototype Stitch | Route SvelteKit Baru | Keterangan & Fitur |
| --- | --- | --- |
| `bcs_assessment_dashboard` | `/` | Hero banner, informasi profil per kategori peserta (`Employee`, `Recruitment — Karyawan`, `Recruitment — Magang / PKL`), Step 1 Verifikasi Data Diri (12–15 field sesuai matriks HR), Step 2 Paket Soal dinamis, Step 3 Scoring & Kirim Hasil + modal resi pengiriman. |
| `bcs_assessment_panduan` + screenshot referensi panduan perangkat | `/panduan` | 2 tab (`PERINGATAN!` UU ITE & Hak Cipta, serta `Panduan Perangkat & Sistem`), kartu kesiapan OS/browser/akun, dan checkbox persetujuan sebelum lanjut. |
| `bcs_assessment_login` | `/login` | Layout glassmorphic ala `bcs-academy-frontend/login`, Username, Password dengan toggle visibility, Captcha 6-digit + tombol refresh + validasi, dan tombol Isi Demo. |
| `bcs_career_home` | *(Dihapus)* | Halaman karir dihapus sesuai ruang lingkup aplikasi asesmen; portal fokus pada alur asesmen peserta. |
| `bcs_assessment_tes_tiu`, `soal_tes_tiu`, `tes_tiu_selesai` | `/tes/tiu` | Intro ber-SVG + 30 soal analogi visual SVG (termasuk Contoh Soal #1 & Figuratif #2), timer berjalan tersembunyi di latar belakang, grid `Daftar Soal` 1–30, `sessionStorage` autosave, dan layar selesai. |
| `bcs_assessment_tes_cfit_3`, `soal_tes_cfit_3`, `tes_cfit_3_selesai` | `/tes/cfit` | Intro + 4 kartu petunjuk/contoh subtes, runner 4 subtes (`Test 1` 13 soal, `Test 2` 14 soal **pilih 2 jawaban**, `Test 3` 13 soal, `Test 4` 10 soal) dengan puzzle SVG deterministik, transisi otomatis antar subtes tanpa tampilan timer di UI, dan layar selesai. |
| `bcs_assessment_kraepelin`, `soal_kraepelin`, `soal_kraepelin_3_kolom_sesi`, `kraepelin_selesai` | `/tes/kraepelin` | Intro ber-SVG + pemilih 2 mode: **3 Kolom / Sesi (17 sesi)** & **50 Kolom Penuh**, menggunakan 50×28 angka asli Item Bank Kraepelin, input keyboard `0–9` + Numpad layar + tombol `Hapus` (terbatas di kolom/sesi aktif) + Fullscreen tanpa timer terlihat di UI. |
| `bcs_assessment_papi_kostick`, `soal_papi_kostick`, `papi_kostick_selesai` | `/tes/papi` | Intro ber-SVG + 90 pasang pernyataan PAPI Kostick asli dari Stitch, navigator 90 nomor, progress bar, `sessionStorage` autosave, timer latar belakang tersembunyi, dan layar selesai. |
| Modul `TBC*` pada kategori `Recruitment — Karyawan` | `/tes/tbc` | 10 soal kompetensi operasional logistik BCS (Pelabuhan, WMS, HSE ISO 45001, Kepabeanan) sebagai modul opsional/tambahan (`T005`), timer latar belakang tersembunyi, dan layar selesai. |
