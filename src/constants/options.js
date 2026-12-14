export const VIOLATION_TYPES = ['FISIK', 'PSIKIS', 'PERUNDUNGAN', 'SEKSUAL', 'DISKRIMINASI', 'KEBIJAKAN']
export const CASE_STATUSES = ['DILAPORKAN', 'PERLU_DILENGKAPI', 'PENELAAHAN', 'PEMERIKSAAN', 'REKOMENDASI', 'KEPUTUSAN', 'PEMANTAUAN', 'SELESAI']

// Pihak yang "sudah dituju" sebelum melapor. Dipakai dropdown agar data
// konsisten; "Lainnya" menampilkan input teks bebas.
export const REPORTED_TO_OPTIONS = [
  'Dosen Wali',
  'Ketua Program Studi',
  'Dekan / Pimpinan Fakultas',
  'Unit Layanan Psikologi / Konseling',
  'Satgas PPKPT',
  'Unit Kepegawaian / SDM',
  'Kepolisian',
  'Lainnya',
]
