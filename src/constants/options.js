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

// Revisi #10/R18: hasil penelaahan hanya dua nilai. Label dipakai seragam di
// dropdown form dan detail kasus.
export const REVIEW_RESULTS = [
  { value: 'DILANJUTKAN', label: 'Dilanjutkan ke pemeriksaan' },
  { value: 'DITUTUP', label: 'Ditutup (tidak dilanjutkan)' },
]
export const REVIEW_RESULT_LABELS = Object.fromEntries(REVIEW_RESULTS.map((item) => [item.value, item.label]))

// Revisi #17: tipe pihak yang diperiksa pada sesi pemeriksaan.
export const EXAM_TYPES = [
  { value: 'TERLAPOR', label: 'Terlapor' },
  { value: 'KORBAN', label: 'Korban' },
  { value: 'SAKSI', label: 'Saksi' },
  { value: 'AHLI', label: 'Ahli' },
]
export const EXAM_TYPE_LABELS = Object.fromEntries(EXAM_TYPES.map((item) => [item.value, item.label]))

// Pemetaan parties.category -> sanctions.actor_role (default teknis Fase 3).
export const ACTOR_ROLE_BY_CATEGORY = {
  MAHASISWA: 'MAHASISWA',
  DOSEN: 'DOSEN_NON_ASN',
  TENAGA_KEPENDIDIKAN: 'TENDIK_NON_ASN',
  LAINNYA: 'MITRA',
}

// Revisi R24: followup master dipisah menurut level pencatatan.
// - Per terlapor (analisis): R04 untuk TERBUKTI, R01–R03 untuk TIDAK_TERBUKTI.
// - Tingkat kasus (kesimpulan): R05–R08 untuk korban/saksi/kebijakan.
export const TERLAPOR_FOLLOWUP_IDS_BY_OUTCOME = {
  TERBUKTI: ['R04'],
  TIDAK_TERBUKTI: ['R01', 'R02', 'R03'],
}
export const CASE_LEVEL_FOLLOWUP_IDS = ['R05', 'R06', 'R07', 'R08']

export const recommendationLabels = {
  ADMINISTRATIF: 'Administratif',
  AKADEMIK: 'Akademik',
  KEPEGAWAIAN: 'Kepegawaian',
}
export const severityLabels = { RINGAN: 'Ringan', SEDANG: 'Sedang', BERAT: 'Berat' }
