<script lang="ts">
	import { goto } from '$app/navigation';
	import { assessment } from '$lib/stores/assessment.svelte';

	let activeTab = $state<'peringatan' | 'panduan'>('peringatan');
	let agreed = $state(true);
	let errorMsg = $state('');

	function handleContinue() {
		if (!agreed) {
			errorMsg = 'Silakan centang persetujuan syarat dan ketentuan terlebih dahulu sebelum melanjutkan.';
			return;
		}
		errorMsg = '';
		assessment.agreeGuidelines();
		if (!assessment.isLoggedIn) {
			assessment.login(assessment.username);
		}
		goto('/');
	}
</script>

<svelte:head>
	<title>Panduan & Persetujuan | BCS Assessment</title>
</svelte:head>

<div class="max-w-4xl mx-auto space-y-6">
	<!-- Header -->
	<div class="text-center space-y-3">
		<div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
			<span class="material-symbols-outlined text-sm">looks_one</span>
			<span>Langkah 1: Baca & Setujui Panduan → Langkah 2: Dashboard Asesmen</span>
		</div>
		<br />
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
			role="tab"
			aria-selected={activeTab === 'peringatan'}
			type="button"
			onclick={() => (activeTab = 'peringatan')}
			class="flex items-center justify-between gap-3 px-5 py-3.5 rounded-2xl border text-xs font-bold transition-all cursor-pointer {activeTab === 'peringatan' ? 'bg-rose-600 text-white border-rose-500 shadow-lg shadow-rose-600/20' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'}"
		>
			<span class="flex items-center gap-2">
				<span class="material-symbols-outlined text-lg">warning</span>
				<span>PERINGATAN HAK CIPTA & UU ITE</span>
			</span>
			<span class="material-symbols-outlined text-lg">
				{activeTab === 'peringatan' ? 'expand_less' : 'expand_more'}
			</span>
		</button>

		<button
			role="tab"
			aria-selected={activeTab === 'panduan'}
			type="button"
			onclick={() => (activeTab = 'panduan')}
			class="flex items-center justify-between gap-3 px-5 py-3.5 rounded-2xl border text-xs font-bold transition-all cursor-pointer {activeTab === 'panduan' ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-600/20' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'}"
		>
			<span class="flex items-center gap-2">
				<span class="material-symbols-outlined text-lg">devices</span>
				<span>Panduan Perangkat & Sistem</span>
			</span>
			<span class="material-symbols-outlined text-lg">
				{activeTab === 'panduan' ? 'expand_less' : 'expand_more'}
			</span>
		</button>
	</div>

	<!-- TAB PANEL 1: PERINGATAN -->
	{#if activeTab === 'peringatan'}
		<section role="tabpanel" class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 md:p-8 shadow-sm space-y-5">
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
				<p class="font-black text-slate-900 dark:text-white mt-0.5">Manajemen PT Buana Centra Swakarsa</p>
			</div>

			<div class="flex justify-end">
				<button
					type="button"
					onclick={() => (activeTab = 'panduan')}
					class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-bold hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-all cursor-pointer"
				>
					<span>Lanjut Baca Panduan Perangkat</span>
					<span class="material-symbols-outlined text-base">arrow_forward</span>
				</button>
			</div>
		</section>
	{:else}
		<!-- TAB PANEL 2: PANDUAN & PERSYARATAN -->
		<section role="tabpanel" class="space-y-5">
			<!-- Device & Account Readiness -->
			<div class="grid grid-cols-1 md:grid-cols-2 gap-5">
				<div class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
					<div class="flex items-center gap-2.5">
						<span class="material-symbols-outlined text-indigo-600 dark:text-indigo-400 text-xl">laptop_mac</span>
						<h2 class="text-sm font-black text-slate-900 dark:text-white">Siapkan Perangkat Anda</h2>
					</div>
					<div class="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
						<div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 flex justify-between gap-2">
							<span class="font-bold text-slate-500 dark:text-slate-400">Minimum OS</span>
							<span class="font-bold text-right text-slate-800 dark:text-slate-200">Windows 10 / macOS 12.7 / Android 11 / iOS 15</span>
						</div>
						<div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 flex justify-between gap-2">
							<span class="font-bold text-slate-500 dark:text-slate-400">Browser Disarankan</span>
							<span class="font-bold text-emerald-600 dark:text-emerald-400">Google Chrome / Microsoft Edge Terbaru</span>
						</div>
						<div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 flex justify-between gap-2">
							<span class="font-bold text-slate-500 dark:text-slate-400">Tidak Disarankan</span>
							<span class="font-medium text-rose-600 dark:text-rose-400">Firefox, Opera, Safari, IE</span>
						</div>
						<div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 flex justify-between gap-2">
							<span class="font-bold text-slate-500 dark:text-slate-400">Koneksi & Pengaturan</span>
							<span class="font-bold text-right text-slate-800 dark:text-slate-200">Min. 1 Mbps • JavaScript & Cookies Aktif</span>
						</div>
					</div>
				</div>

				<div class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
					<div class="flex items-center gap-2.5">
						<span class="material-symbols-outlined text-indigo-600 dark:text-indigo-400 text-xl">badge</span>
						<h2 class="text-sm font-black text-slate-900 dark:text-white">Siapkan Akun Anda</h2>
					</div>
					<div class="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
						<div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 space-y-1">
							<p class="font-bold text-slate-800 dark:text-slate-100">Username & Password</p>
							<p>Pastikan penulisan sesuai, termasuk <strong>huruf besar/kecil dan spasi</strong>.</p>
						</div>
						<div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 space-y-1">
							<p class="font-bold text-slate-800 dark:text-slate-100">Waktu Login</p>
							<p><strong>Login</strong> sesuai dengan jadwal yang tertera pada undangan asesmen Anda.</p>
						</div>
						<div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 space-y-1">
							<p class="font-bold text-slate-800 dark:text-slate-100">Batas Percobaan Login</p>
							<p><strong class="text-rose-600 dark:text-rose-400">Dilarang</strong> melakukan percobaan login lebih dari 5 kali.</p>
						</div>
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
		</section>
	{/if}

	<!-- CONSENT & CONTINUE ACTION -->
	<div class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 shadow-sm flex flex-col items-center gap-4 text-center">
		{#if errorMsg}
			<div class="w-full max-w-lg p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs font-semibold">
				{errorMsg}
			</div>
		{/if}

		<label class="inline-flex items-center gap-3 cursor-pointer select-none">
			<input
				type="checkbox"
				bind:checked={agreed}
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
</div>
