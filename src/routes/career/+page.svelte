<script lang="ts">
	import { CAREER_DIVISIONS, CAREER_METRICS, CAREER_PILLARS, JOB_VACANCIES } from '$lib/data/career';
	import type { JobVacancy } from '$lib/types/assessment';

	let searchQuery = $state('');
	let selectedDivision = $state<string>('All');
	let selectedJob = $state<JobVacancy | null>(null);
	let applicantName = $state('');
	let applicantEmail = $state('');
	let applyToast = $state<string | null>(null);

	const filteredJobs = $derived(
		JOB_VACANCIES.filter((job) => {
			const matchesDivision = selectedDivision === 'All' || job.division === selectedDivision;
			if (!matchesDivision) return false;
			if (!searchQuery.trim()) return true;
			const q = searchQuery.toLowerCase();
			return (
				job.title.toLowerCase().includes(q) ||
				job.location.toLowerCase().includes(q) ||
				job.divisionLabel.toLowerCase().includes(q) ||
				job.searchKeywords.includes(q)
			);
		})
	);

	function submitApplication(e: Event) {
		e.preventDefault();
		if (!selectedJob) return;
		const title = selectedJob.title;
		selectedJob = null;
		applicantName = '';
		applicantEmail = '';
		applyToast = `Lamaran untuk posisi ${title} berhasil dicatat. Anda dapat melanjutkan ke Portal Asesmen.`;
	}
</script>

<svelte:head>
	<title>BCS Career | PT Buana Centra Swakarsa</title>
</svelte:head>

<div class="space-y-8">
	<!-- HERO BANNER -->
	<section class="relative rounded-3xl p-6 md:p-10 bg-gradient-to-r from-indigo-900 via-indigo-950 to-purple-950 border border-indigo-800/40 shadow-xl overflow-hidden">
		<div class="absolute -right-12 -top-12 w-72 h-72 bg-purple-500/15 rounded-full blur-3xl pointer-events-none"></div>

		<div class="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
			<div class="lg:col-span-7 space-y-4">
				<div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-200 border border-indigo-500/30 text-xs font-bold uppercase tracking-wider">
					<span class="material-symbols-outlined text-sm">local_shipping</span>
					<span>PT Buana Centra Swakarsa</span>
				</div>
				<h1 class="text-2xl md:text-4xl font-black text-white tracking-tight text-balance">
					Selamat Datang di BCS Career
				</h1>
				<p class="text-xs md:text-sm text-slate-300 leading-relaxed max-w-2xl">
					Portal karir resmi PT Buana Centra Swakarsa untuk menjembatani talenta terbaik di jaringan logistik terpadu, terminal pelabuhan, pergudangan berikat, dan transportasi armada nasional.
				</p>

				<div class="pt-2 flex flex-wrap items-center gap-3">
					<a
						href="#vacancies"
						class="px-5 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg shadow-indigo-600/30 transition-all inline-flex items-center gap-2"
					>
						<span class="material-symbols-outlined text-base">work</span>
						<span>Jelajahi Lowongan ({JOB_VACANCIES.length})</span>
					</a>
					<a
						href="/"
						class="px-5 py-3 rounded-2xl bg-slate-900/80 hover:bg-slate-800 text-white border border-slate-700 text-xs font-bold transition-all inline-flex items-center gap-2"
					>
						<span class="material-symbols-outlined text-base">fact_check</span>
						<span>Buka Portal Asesmen</span>
					</a>
				</div>
			</div>

			<div class="lg:col-span-5 grid grid-cols-3 gap-3 bg-slate-900/80 backdrop-blur-md rounded-2xl p-5 border border-slate-800 text-center">
				{#each CAREER_METRICS as metric}
					<div>
						<p class="text-xl md:text-2xl font-black text-white tabular-nums">{metric.value}</p>
						<p class="text-[10px] font-semibold text-slate-400 mt-1 leading-snug">{metric.label}</p>
					</div>
				{/each}
			</div>
		</div>
	</section>

	{#if applyToast}
		<div class="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
			<div class="flex items-center gap-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
				<span class="material-symbols-outlined text-lg fill">check_circle</span>
				<span>{applyToast}</span>
			</div>
			<div class="flex items-center gap-2">
				<a href="/" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold">
					Ke Dashboard Asesmen
				</a>
				<button
					type="button"
					onclick={() => (applyToast = null)}
					class="p-1 text-emerald-700 dark:text-emerald-300 cursor-pointer"
					aria-label="Tutup notifikasi"
				>
					<span class="material-symbols-outlined text-base">close</span>
				</button>
			</div>
		</div>
	{/if}

	<!-- FEATURED JOB VACANCIES -->
	<section id="vacancies" class="space-y-5">
		<div class="flex flex-col md:flex-row md:items-end justify-between gap-4">
			<div>
				<h2 class="text-xl font-black text-slate-900 dark:text-white tracking-tight">Lowongan Karir Tersedia</h2>
				<p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
					Temukan peluang di terminal pelabuhan, operasi armada, pergudangan, dan kantor pusat.
				</p>
			</div>

			<div class="relative w-full md:w-72">
				<span class="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 text-lg">search</span>
				<input
					type="search"
					bind:value={searchQuery}
					placeholder="Cari posisi, divisi, kota (mis. Cilegon)..."
					class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:border-indigo-500 rounded-2xl py-2.5 pl-10 pr-4 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 shadow-xs"
				/>
			</div>
		</div>

		<!-- Division Pills & Count -->
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div class="flex items-center gap-2 overflow-x-auto pb-1">
				{#each CAREER_DIVISIONS as div}
					{@const isSelected = selectedDivision === div.id}
					<button
						type="button"
						onclick={() => (selectedDivision = div.id)}
						class="px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer {isSelected ? 'bg-indigo-600 text-white shadow-md' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white shadow-xs'}"
					>
						{div.label}
					</button>
				{/each}
			</div>

			<span class="text-xs font-bold text-slate-500 dark:text-slate-400 tabular-nums">
				Menampilkan {filteredJobs.length} posisi terbuka
			</span>
		</div>

		{#if filteredJobs.length === 0}
			<div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-10 text-center text-xs text-slate-500 dark:text-slate-400">
				Tidak ada lowongan yang sesuai dengan kata kunci atau filter divisi yang dipilih.
			</div>
		{:else}
			<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
				{#each filteredJobs as job}
					<article class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 shadow-sm hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-lg transition-all duration-200 flex flex-col justify-between group">
						<div>
							<div class="flex items-center justify-between gap-2 mb-3">
								<span class="px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
									{job.divisionLabel} • {job.employmentType}
								</span>
							</div>

							<h3 class="text-base font-black text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors mb-1">
								{job.title}
							</h3>
							<p class="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1 mb-3">
								<span class="material-symbols-outlined text-sm text-indigo-500">location_on</span>
								<span>{job.location}</span>
							</p>
							<p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
								{job.summary}
							</p>
						</div>

						<footer class="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3">
							<span class="font-mono text-[11px] font-bold text-slate-400 dark:text-slate-500">
								{job.reqCode}
							</span>
							<button
								type="button"
								onclick={() => (selectedJob = job)}
								class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-sm cursor-pointer active:scale-95"
							>
								Lamar Sekarang
							</button>
						</footer>
					</article>
				{/each}
			</div>
		{/if}
	</section>

	<!-- COMPANY CULTURE & VALUES -->
	<section id="about" class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 md:p-8 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
		<div class="lg:col-span-6 space-y-4">
			<span class="inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
				Tentang PT Buana Centra Swakarsa
			</span>
			<h2 class="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
				Menggerakkan Rantai Pasok Indonesia Bersama Talenta Terbaik
			</h2>
			<p class="text-xs md:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
				Di PT Buana Centra Swakarsa (BCS), tim kami menjalankan layanan freight forwarding end-to-end, transportasi kargo berat, serta pergudangan berikat di seluruh Nusantara dengan dukungan pelatihan keselamatan berkelanjutan dan jalur pengembangan karir yang terukur.
			</p>
		</div>

		<div class="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
			{#each CAREER_PILLARS as pillar}
				<div class="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 space-y-2">
					<div class="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
						<span class="material-symbols-outlined text-xl">{pillar.icon}</span>
					</div>
					<h3 class="text-sm font-black text-slate-900 dark:text-white">{pillar.title}</h3>
					<p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{pillar.desc}</p>
				</div>
			{/each}
		</div>
	</section>
</div>

<!-- QUICK APPLY MODAL -->
{#if selectedJob}
	<div class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
		<div role="dialog" aria-modal="true" aria-labelledby="apply-modal-title" class="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
			<div class="flex items-start justify-between gap-3">
				<div>
					<span class="font-mono text-[11px] font-bold text-indigo-600 dark:text-indigo-400">{selectedJob.reqCode}</span>
					<h3 id="apply-modal-title" class="text-lg font-black text-slate-900 dark:text-white tracking-tight">
						Lamar: {selectedJob.title}
					</h3>
					<p class="text-xs text-slate-500 dark:text-slate-400">{selectedJob.location}</p>
				</div>
				<button
					type="button"
					onclick={() => (selectedJob = null)}
					class="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
					aria-label="Tutup modal lamaran"
				>
					<span class="material-symbols-outlined text-xl">close</span>
				</button>
			</div>

			<form onsubmit={submitApplication} class="space-y-4">
				<label class="block space-y-1.5">
					<span class="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Nama Lengkap</span>
					<input
						type="text"
						bind:value={applicantName}
						required
						placeholder="Nama lengkap sesuai KTP"
						class="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl py-2.5 px-4 text-xs text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
					/>
				</label>

				<label class="block space-y-1.5">
					<span class="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Email Aktif</span>
					<input
						type="email"
						bind:value={applicantEmail}
						required
						placeholder="email.anda@contoh.com"
						class="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl py-2.5 px-4 text-xs text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
					/>
				</label>

				<div class="flex items-center gap-3 pt-2">
					<button
						type="button"
						onclick={() => (selectedJob = null)}
						class="px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold cursor-pointer"
					>
						Batal
					</button>
					<button
						type="submit"
						class="flex-1 py-2.5 px-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-black shadow-md cursor-pointer"
					>
						Kirim Lamaran
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}
