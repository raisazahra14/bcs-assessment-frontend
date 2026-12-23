<script lang="ts">
	import { goto } from '$app/navigation';
	import { theme } from '$lib/theme.svelte';
	import { assessment } from '$lib/stores/assessment.svelte';

	const currentYear = new Date().getFullYear();
	let activeTab = $state<'peringatan' | 'panduan'>('peringatan');
	let hasVisitedPanduanTab = $state(false);
	let agreed = $state(false);
	let errorMsg = $state('');
	let tabPeringatanEl = $state<HTMLButtonElement | null>(null);
	let tabPanduanEl = $state<HTMLButtonElement | null>(null);

	function selectTab(tab: 'peringatan' | 'panduan', focusTab = false) {
		activeTab = tab;
		if (tab === 'panduan') {
			hasVisitedPanduanTab = true;
			errorMsg = '';
		}
		if (focusTab) {
			(tab === 'peringatan' ? tabPeringatanEl : tabPanduanEl)?.focus();
		}
	}

	function handleTabKeyDown(e: KeyboardEvent) {
		if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
			e.preventDefault();
			selectTab(activeTab === 'peringatan' ? 'panduan' : 'peringatan', true);
		} else if (e.key === 'Home') {
			e.preventDefault();
			selectTab('peringatan', true);
		} else if (e.key === 'End') {
			e.preventDefault();
			selectTab('panduan', true);
		}
	}

	function handleContinue() {
		if (!hasVisitedPanduanTab) {
			errorMsg = 'Silakan baca tab "Panduan Akun & Sistem" terlebih dahulu sebelum melanjutkan.';
			return;
		}
		if (!agreed) {
			errorMsg = 'Silakan centang persetujuan syarat dan ketentuan terlebih dahulu sebelum melanjutkan.';
			return;
		}
		errorMsg = '';
		assessment.agreeGuidelines();
		goto('/login', { replaceState: true });
	}
</script>

<svelte:head>
	<title>Panduan & Persetujuan | BCS Assessment</title>
</svelte:head>

{#if !assessment.isLoggedIn}
<div class="min-h-screen w-full py-8 md:py-12 px-4 md:px-8 relative overflow-hidden">
	<!-- Theme Toggle Button in corner -->
	<div class="absolute top-4 right-4 z-20">
		<button
			type="button"
			onclick={() => theme.toggle()}
			class="p-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-white shadow-sm transition-all cursor-pointer"
			title="Ganti Tema (Light / Dark)"
			aria-label="Ganti tema tampilan"
		>
			<span class="material-symbols-outlined text-lg hidden dark:block">light_mode</span>
			<span class="material-symbols-outlined text-lg block dark:hidden">dark_mode</span>
		</button>
	</div>

	<div class="max-w-4xl mx-auto space-y-6 relative z-10">
	<!-- Header -->
	<div class="text-center space-y-3">
		<div class="inline-flex items-center gap-3 px-4 py-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
			<img src="/bcs-logo.png" alt="BCS Logistics" class="h-6 w-auto object-contain" />
			<span class="h-4 w-px bg-slate-200 dark:bg-slate-700"></span>
			<span class="text-xs font-black text-indigo-600 dark:text-indigo-400 tracking-tight">Assessment Center</span>
		</div>
		<h1 class="text-2xl md:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
			Panduan & Persetujuan Pelaksanaan Asesmen
		</h1>
		<p class="text-xs md:text-sm text-slate-500 dark:text-slate-400">
			Pastikan untuk membaca dua bagian penjelasan penting berikut sebelum memulai sesi tes.
		</p>
	</div>

	<!-- Two Pill Tabs -->
	<div role="tablist" aria-label="Bagian penjelasan asesmen" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
		<button
			bind:this={tabPeringatanEl}
			id="tab-peringatan"
			role="tab"
			aria-selected={activeTab === 'peringatan'}
			aria-controls="panel-peringatan"
			tabindex={activeTab === 'peringatan' ? 0 : -1}
			type="button"
			onclick={() => selectTab('peringatan')}
			onkeydown={handleTabKeyDown}
			class="flex items-center justify-between gap-3 px-5 py-3.5 rounded-2xl border text-xs font-bold transition-all cursor-pointer {activeTab === 'peringatan' ? 'bg-rose-600 text-white border-rose-500 shadow-lg shadow-rose-600/20' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'}"
		>
			<span class="flex items-center gap-2">
				<span class="material-symbols-outlined text-lg">warning</span>
				<span>PERINGATAN HAK CIPTA & UU ITE</span>
			</span>
			<span class="material-symbols-outlined text-lg fill">
				check_circle
			</span>
		</button>

		<button
			bind:this={tabPanduanEl}
			id="tab-panduan"
			role="tab"
			aria-selected={activeTab === 'panduan'}
			aria-controls="panel-panduan"
			tabindex={activeTab === 'panduan' ? 0 : -1}
			type="button"
			onclick={() => selectTab('panduan')}
			onkeydown={handleTabKeyDown}
			class="flex items-center justify-between gap-3 px-5 py-3.5 rounded-2xl border text-xs font-bold transition-all cursor-pointer {activeTab === 'panduan' ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-600/20' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'}"
		>
			<span class="flex items-center gap-2">
				<span class="material-symbols-outlined text-lg">menu_book</span>
				<span>Panduan Akun & Sistem</span>
			</span>
			<span class="material-symbols-outlined text-lg {hasVisitedPanduanTab ? 'fill' : ''}">
				{hasVisitedPanduanTab ? 'check_circle' : 'radio_button_unchecked'}
			</span>
		</button>
	</div>

	<!-- TAB PANEL 1: PERINGATAN -->
	{#if activeTab === 'peringatan'}
		<div id="panel-peringatan" role="tabpanel" aria-labelledby="tab-peringatan" tabindex="0" class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 md:p-8 shadow-sm space-y-5">
			<p class="text-sm font-bold text-slate-900 dark:text-white">
				Aplikasi Kami dilindungi Undang-Undang terkait Hak Cipta dan Merek.
			</p>

			<div class="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 text-rose-700 dark:text-rose-300 text-xs md:text-sm font-semibold italic leading-relaxed">
				Sesuai dengan Undang-Undang Nomor 11 Tahun 2008 beserta perubahannya, kami mengingatkan bahwa segala bentuk pelanggaran, baik oleh individu maupun kelompok, yang tanpa hak melanggar keamanan dan perlindungan data orang lain dapat dikenakan sanksi pidana. Pelanggaran ini dapat mengakibatkan denda maksimal Rp. 12.000.000.000 (dua belas miliar rupiah) atau hukuman penjara hingga 12 (dua belas) tahun.
			</div>

			<div class="space-y-2.5 text-xs md:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
				<p class="font-semibold text-slate-800 dark:text-slate-100">
					Kami selaku penyelenggara pelaksanaan proses asesmen akan menindaklanjuti jika didapatkan indikasi tindakan pelanggaran terhadap Undang-Undang tersebut. PT Buana Centra Swakarsa akan melakukan tindakan sebagai berikut:
				</p>
				<ul class="space-y-2 pl-1">
					<li class="flex items-start gap-2.5">
						<span class="material-symbols-outlined text-rose-500 text-base mt-0.5 shrink-0">gavel</span>
						<span>Menghentikan seluruh proses asesmen kandidat yang terindikasi melakukan pelanggaran.</span>
					</li>
					<li class="flex items-start gap-2.5">
						<span class="material-symbols-outlined text-rose-500 text-base mt-0.5 shrink-0">report</span>
						<span>Melaporkan kepada tim asesmen internal terkait pelanggaran yang dilakukan oleh kandidat tersebut.</span>
					</li>
					<li class="flex items-start gap-2.5">
						<span class="material-symbols-outlined text-rose-500 text-base mt-0.5 shrink-0">local_police</span>
						<span>Melaporkan kandidat tersebut kepada pihak berwajib (Kepolisian Republik Indonesia) terkait pelanggaran atas Undang-Undang di atas.</span>
					</li>
				</ul>
			</div>

			<div class="pt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
				<p>Demikian disampaikan, terima kasih.</p>
				<p class="font-black text-slate-900 dark:text-white mt-0.5">PT Buana Centra Swakarsa</p>
			</div>

			<div class="flex justify-end">
				<button
					type="button"
					onclick={() => selectTab('panduan')}
					class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-bold hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-all cursor-pointer"
				>
					<span>Lanjut Baca Panduan Akun & Sistem</span>
					<span class="material-symbols-outlined text-base">arrow_forward</span>
				</button>
			</div>
		</div>
	{:else}
		<!-- TAB PANEL 2: PANDUAN & PERSYARATAN -->
		<div id="panel-panduan" role="tabpanel" aria-labelledby="tab-panduan" tabindex="0" class="space-y-5">
			<!-- Account Readiness -->
			<div class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 md:p-8 shadow-sm space-y-4">
				<div class="flex items-center gap-2.5">
					<span class="material-symbols-outlined text-indigo-600 dark:text-indigo-400 text-xl">badge</span>
					<h2 class="text-sm font-black text-slate-900 dark:text-white">Siapkan Akun Anda</h2>
				</div>
				<div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-300">
					<div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 space-y-1">
						<p class="font-bold text-slate-800 dark:text-slate-100">Username &amp; Password</p>
						<p><strong>Karyawan internal</strong> menggunakan email &amp; password akun <strong>Presensi / BCS Academy</strong>. <strong>Kandidat eksternal</strong> menggunakan akun yang diberikan Tim HR. Pastikan penulisan sesuai, termasuk huruf besar/kecil dan spasi.</p>
					</div>
					<div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 space-y-1">
						<p class="font-bold text-slate-800 dark:text-slate-100">Waktu Login &amp; Batas Sesi</p>
						<p><strong>Login</strong> sesuai jadwal undangan. Total sesi aktif berlaku maksimal <strong>2 jam sejak login</strong>.</p>
					</div>
				</div>
			</div>

			<!-- System Behavior & Data Confidentiality -->
			<div class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 md:p-8 shadow-sm space-y-5">
				<div class="space-y-2">
					<h3 class="text-sm font-black text-slate-900 dark:text-white">Cara Kerja Sistem:</h3>
					<ul class="space-y-2 text-xs md:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
						<li class="flex items-start gap-2.5">
							<span class="material-symbols-outlined text-indigo-500 text-base mt-0.5 shrink-0 fill">check_circle</span>
							<span>Setiap bagian asesmen memiliki waktu yang berbeda. Jika waktu habis, sistem akan otomatis melanjutkan ke bagian berikutnya.</span>
						</li>
						<li class="flex items-start gap-2.5">
							<span class="material-symbols-outlined text-indigo-500 text-base mt-0.5 shrink-0 fill">check_circle</span>
							<span><strong>Batas Waktu Sesi 2 Jam &amp; Reset Otomatis:</strong> Total waktu sesi Anda sejak berhasil login (termasuk saat berada di halaman Dashboard maupun selama mengerjakan tes) adalah maksimal <strong>2 jam</strong>. Jika melebihi 2 jam sebelum seluruh hasil dikirim, sesi otomatis berakhir, seluruh progres tes di-reset dari awal, dan Anda diarahkan kembali ke halaman login.</span>
						</li>
						<li class="flex items-start gap-2.5">
							<span class="material-symbols-outlined text-indigo-500 text-base mt-0.5 shrink-0 fill">check_circle</span>
							<span><strong>Ketentuan Login Ulang:</strong> Apabila sesi berakhir karena melewati batas 2 jam, akun <strong>kandidat</strong> akan terkunci (tidak dapat login ulang), sedangkan khusus <strong>karyawan internal</strong> diperbolehkan login ulang hingga maksimal <strong>3 kali sesi</strong> (1 login awal + 2 kali login ulang).</span>
						</li>
						<li class="flex items-start gap-2.5">
							<span class="material-symbols-outlined text-indigo-500 text-base mt-0.5 shrink-0 fill">check_circle</span>
							<span>Semua aktivitas Anda, termasuk login dan percobaan pengerjaan, akan tercatat oleh sistem. Jika ada indikasi kecurangan, akses Anda akan terkunci.</span>
						</li>
						<li class="flex items-start gap-2.5">
							<span class="material-symbols-outlined text-indigo-500 text-base mt-0.5 shrink-0 fill">check_circle</span>
							<span>Selama asesmen, sistem dapat mengambil gambar Anda dan lingkungan sekitar melalui webcam sebagai bagian dari pengawasan untuk kelengkapan dokumentasi pelaksanaan asesmen.</span>
						</li>
					</ul>
				</div>

				<div class="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
					<h3 class="text-sm font-black text-slate-900 dark:text-white">Keamanan Data:</h3>
					<p class="text-xs md:text-sm text-slate-600 dark:text-slate-300 flex items-start gap-2.5">
						<span class="material-symbols-outlined text-emerald-500 text-base mt-0.5 shrink-0 fill">verified_user</span>
						<span>Semua data dan rekaman selama asesmen terjaga kerahasiaannya, hanya digunakan untuk kepentingan asesmen PT Buana Centra Swakarsa.</span>
					</p>
				</div>

				<p class="text-xs font-semibold italic text-rose-600 dark:text-rose-400 text-center pt-2 max-w-2xl mx-auto">
					Pelanggaran hukum yang berkaitan dengan penyebarluasan informasi oleh pihak eksternal berada di luar tanggung jawab PT Buana Centra Swakarsa dan Perusahaan Afiliasi.
				</p>
			</div>
		</div>
	{/if}

	<!-- CONSENT & CONTINUE ACTION -->
	<div class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 shadow-sm flex flex-col items-center gap-4 text-center">
		{#if errorMsg}
			<div class="w-full max-w-lg p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs font-semibold space-y-2">
				<p>{errorMsg}</p>
				{#if !hasVisitedPanduanTab}
					<button
						type="button"
						onclick={() => selectTab('panduan')}
						class="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-indigo-600 text-white text-[11px] font-bold cursor-pointer hover:bg-indigo-500"
					>
						<span>Buka Panduan Akun & Sistem</span>
						<span class="material-symbols-outlined text-sm">arrow_forward</span>
					</button>
				{/if}
			</div>
		{/if}

		<label class="inline-flex items-center gap-3 cursor-pointer select-none">
			<input
				type="checkbox"
				bind:checked={agreed}
				onchange={() => {
					if (agreed) errorMsg = '';
				}}
				class="w-5 h-5 rounded-md text-indigo-600 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-indigo-500 cursor-pointer"
			/>
			<span class="text-xs md:text-sm font-bold text-slate-800 dark:text-slate-100">
				Saya menyatakan sudah memahami dan menyetujui syarat dan ketentuan yang berlaku.
			</span>
		</label>

		<button
			type="button"
			onclick={handleContinue}
			class="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-black shadow-lg shadow-indigo-600/25 transition-all cursor-pointer active:scale-95"
		>
			<span>Setuju dan Lanjutkan</span>
			<span class="material-symbols-outlined text-base">chevron_right</span>
		</button>
	</div>

		<p class="text-center text-[11px] text-slate-500 dark:text-slate-400 pt-2">
			Copyright © {currentYear} PT Buana Centra Swakarsa. All rights reserved.
		</p>
	</div>
</div>
{/if}
