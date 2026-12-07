import type { TbcQuestion } from '$lib/types/assessment';

export const TBC_DURATION_SECONDS = 20 * 60; // 20 Menit

export const TBC_QUESTIONS: TbcQuestion[] = [
	{
		id: 1,
		category: 'Operasional Pelabuhan & Dispatch',
		question: 'Dokumen utama yang memastikan kontainer impor telah menyelesaikan kewajiban pabean dan siap keluar dari terminal pelabuhan (gate-out) adalah:',
		options: [
			{ key: 'A', text: 'SPPB (Surat Persetujuan Pengeluaran Barang)' },
			{ key: 'B', text: 'Purchase Order (PO) Internal' },
			{ key: 'C', text: 'Surat Jalan Pengemudi Kosong' },
			{ key: 'D', text: 'Packing List Sementara' }
		],
		correctKey: 'A'
	},
	{
		id: 2,
		category: 'Warehouse Management (WMS)',
		question: 'Untuk barang industri dengan sensitivitas kedaluwarsa atau batas garansi penyimpanan, metode pengeluaran stok yang paling tepat diterapkan di gudang adalah:',
		options: [
			{ key: 'A', text: 'LIFO (Last-In, First-Out)' },
			{ key: 'B', text: 'FEFO (First-Expired, First-Out)' },
			{ key: 'C', text: 'Random Bin Picking' },
			{ key: 'D', text: 'Bulk Stacking tanpa labeling' }
		],
		correctKey: 'B'
	},
	{
		id: 3,
		category: 'K3 & Fleet Safety (ISO 45001)',
		question: 'Sebelum mengoperasikan truk trailer heavy-duty menuju pelabuhan, pemeriksaan wajib yang harus diselesaikan pengemudi bersama koordinator armada adalah:',
		options: [
			{ key: 'A', text: 'Evaluasi performa bulanan divisi' },
			{ key: 'B', text: 'Pengecekan P2H (Pemeriksaan & Perawatan Harian) meliputi rem, ban, lampu, dan twist-lock' },
			{ key: 'C', text: 'Rekonsiliasi faktur pajak tahunan' },
			{ key: 'D', text: 'Pelatihan kepemimpinan tingkat lanjut' }
		],
		correctKey: 'B'
	},
	{
		id: 4,
		category: 'Supply Chain SLA',
		question: 'Apabila terjadi antrean padat di gate pelabuhan yang berisiko menurunkan ketepatan On-Time Delivery (OTD), langkah koordinasi pertama yang paling efektif adalah:',
		options: [
			{ key: 'A', text: 'Menunggu hingga jadwal shift malam tanpa laporan' },
			{ key: 'B', text: 'Menginformasikan estimasi keterlambatan (ETA revisi) secara proaktif ke tim operasional dan klien serta menyiapkan rute alternatif' },
			{ key: 'C', text: 'Membatalkan seluruh jadwal pengiriman hari tersebut' },
			{ key: 'D', text: 'Menurunkan muatan di bahu jalan terdekat' }
		],
		correctKey: 'B'
	},
	{
		id: 5,
		category: 'Warehouse Inventory',
		question: 'Selisih antara stok fisik di rak gudang dengan data pada sistem WMS disebut variance. Prosedur verifikasi berkala tanpa harus menghentikan seluruh operasional gudang adalah:',
		options: [
			{ key: 'A', text: 'Cycle Counting terjadwal berdasarkan klasifikasi ABC' },
			{ key: 'B', text: 'Penghapusan data stok lama secara manual' },
			{ key: 'C', text: 'Penutupan gudang selama 7 hari kerja' },
			{ key: 'D', text: 'Pengiriman ulang barang tanpa dokumen' }
		],
		correctKey: 'A'
	},
	{
		id: 6,
		category: 'Bonded Zone & Kepabeanan',
		question: 'Dalam proses ekspor kargo resmi dari kawasan berikat atau gudang pengirim menuju pelabuhan muat, dokumen pemberitahuan pabean ekspor yang digunakan adalah:',
		options: [
			{ key: 'A', text: 'PIB (Pemberitahuan Impor Barang)' },
			{ key: 'B', text: 'PEB (Pemberitahuan Ekspor Barang)' },
			{ key: 'C', text: 'Berita Acara Kehilangan Barang' },
			{ key: 'D', text: 'Memo Internal Gudang' }
		],
		correctKey: 'B'
	},
	{
		id: 7,
		category: 'Keselamatan Gudang & Material Handling',
		question: 'Saat operator forklift memindahkan palet bermuatan tinggi yang menghalangi pandangan ke depan, prosedur keselamatan K3 yang benar adalah:',
		options: [
			{ key: 'A', text: 'Mengemudi dengan kecepatan penuh sambil membunyikan klakson terus-menerus' },
			{ key: 'B', text: 'Menaikkan garpu setinggi mungkin agar bagian bawah terlihat' },
			{ key: 'C', text: 'Berjalan mundur secara perlahan dengan pandangan menoleh ke arah gerak dan dipandu spotter bila perlu' },
			{ key: 'D', text: 'Menurunkan muatan secara mendadak di persimpangan lorong' }
		],
		correctKey: 'C'
	},
	{
		id: 8,
		category: 'Fleet Dispatch & Routing',
		question: 'Indikator utama yang mengukur efektivitas pemanfaatan kapasitas angkut armada dibandingkan total kapasitas tersedia dalam satu siklus pengiriman adalah:',
		options: [
			{ key: 'A', text: 'Load Factor / Utilisasi Muatan' },
			{ key: 'B', text: 'Turnover Karyawan' },
			{ key: 'C', text: 'Lead Time Pembayaran' },
			{ key: 'D', text: 'Tingkat Kehadiran Rapat' }
		],
		correctKey: 'A'
	},
	{
		id: 9,
		category: 'Cross-Docking',
		question: 'Keunggulan utama sistem cross-docking pada pusat distribusi logistik adalah:',
		options: [
			{ key: 'A', text: 'Menambah durasi penyimpanan barang di rak hingga beberapa bulan' },
			{ key: 'B', text: 'Mempercepat pemindahan barang langsung dari kendaraan inbound ke kendaraan outbound dengan waktu simpan minimal' },
			{ key: 'C', text: 'Menggandakan proses pencatatan kertas manual' },
			{ key: 'D', text: 'Menghilangkan kebutuhan pengecekan kualitas penerimaan barang' }
		],
		correctKey: 'B'
	},
	{
		id: 10,
		category: 'Pelaporan Insiden HSE',
		question: 'Ketika menemukan kondisi tidak aman (unsafe condition) seperti tumpahan oli di area loading dock, tindakan paling tepat sesuai budaya Zero-Incident adalah:',
		options: [
			{ key: 'A', text: 'Membiarkannya hingga petugas kebersihan datang di akhir shift' },
			{ key: 'B', text: 'Memasang pembatas area sementara, membersihkan dengan spill kit sesuai prosedur, dan mencatat laporan hazard ke tim HSE' },
			{ key: 'C', text: 'Menutupinya dengan kardus bekas tanpa memberi tanda' },
			{ key: 'D', text: 'Meminta kendaraan melintas lebih cepat' }
		],
		correctKey: 'B'
	}
];
