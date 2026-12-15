import { apiRequest } from './apiClient'
import { mockResponse } from './mock'

const useMock = import.meta.env.VITE_USE_MOCK !== 'false'

// Cadangan saat mode mock atau katalog gagal dimuat. ID mengikuti
// ppkpt_master.violations (R15); label/deskripsi sama dengan master.
export const FALLBACK_VIOLATIONS = [
  { id: 'FISIK', label: 'Kekerasan fisik', description: 'Kontak fisik dengan atau tanpa alat' },
  { id: 'PSIKIS', label: 'Kekerasan psikis', description: 'Perbuatan nonfisik yang merendahkan, menghina, menakuti, atau membuat tidak nyaman' },
  { id: 'PERUNDUNGAN', label: 'Perundungan', description: 'Pola penganiayaan fisik dan/atau kekerasan psikis berulang dengan ketimpangan kuasa' },
  { id: 'SEKSUAL', label: 'Kekerasan seksual', description: 'Serangan atau pelecehan tubuh atau fungsi reproduksi terkait ketimpangan kuasa dan/atau gender' },
  { id: 'DISKRIMINASI', label: 'Diskriminasi dan intoleransi', description: 'Pembedaan, pengecualian, atau pembatasan berdasarkan identitas atau kemampuan' },
  { id: 'KEBIJAKAN', label: 'Kebijakan yang mengandung kekerasan', description: 'Kebijakan yang mengandung kekerasan; periksa naskah resmi' },
]

const FALLBACK_ETHICS = [
  { id: 'E01', ethics_level: 'SEDANG', label: 'Ancaman, pemerasan atau teror terhadap warga kampus', clause: { locator: '19(2) g', summary: 'Ancaman, pemerasan atau teror terhadap warga kampus' }, regulation_title: 'Pedoman Kode Etik Mahasiswa Universitas Telkom', regulation_number: 'PU.009/KMH03/KKA-BKM/2026', version_id: 'TELU_ETIK_MHS_V1', review_status: 'PENDING_LEGAL_APPROVAL' },
  { id: 'E02', ethics_level: 'BERAT', label: 'Perbuatan pidana atau perkelahian dan tindakan lain yang mengganggu pembelajaran', clause: { locator: '19(2) h', summary: 'Perbuatan pidana atau perkelahian dan tindakan lain yang mengganggu pembelajaran' }, regulation_title: 'Pedoman Kode Etik Mahasiswa Universitas Telkom', regulation_number: 'PU.009/KMH03/KKA-BKM/2026', version_id: 'TELU_ETIK_MHS_V1', review_status: 'PENDING_LEGAL_APPROVAL' },
  { id: 'E03', ethics_level: 'SEDANG', label: 'Hoaks, ujaran kebencian atau provokasi', clause: { locator: '19(3) b', summary: 'Hoaks, ujaran kebencian atau provokasi' }, regulation_title: 'Pedoman Kode Etik Mahasiswa Universitas Telkom', regulation_number: 'PU.009/KMH03/KKA-BKM/2026', version_id: 'TELU_ETIK_MHS_V1', review_status: 'PENDING_LEGAL_APPROVAL' },
  { id: 'E04', ethics_level: 'SEDANG', label: 'Penyebaran data pribadi sivitas tanpa persetujuan', clause: { locator: '19(3) c', summary: 'Penyebaran data pribadi sivitas tanpa persetujuan' }, regulation_title: 'Pedoman Kode Etik Mahasiswa Universitas Telkom', regulation_number: 'PU.009/KMH03/KKA-BKM/2026', version_id: 'TELU_ETIK_MHS_V1', review_status: 'PENDING_LEGAL_APPROVAL' },
  { id: 'E05', ethics_level: 'SEDANG', label: 'Konten manipulatif yang merugikan individu atau lembaga', clause: { locator: '19(3) d', summary: 'Konten manipulatif yang merugikan individu atau lembaga' }, regulation_title: 'Pedoman Kode Etik Mahasiswa Universitas Telkom', regulation_number: 'PU.009/KMH03/KKA-BKM/2026', version_id: 'TELU_ETIK_MHS_V1', review_status: 'PENDING_LEGAL_APPROVAL' },
  { id: 'E06', ethics_level: 'BERAT', label: 'Penghinaan, pelecehan, penguntitan atau doxing di ruang digital', clause: { locator: '19(3) g', summary: 'Penghinaan, pelecehan, penguntitan atau doxing di ruang digital' }, regulation_title: 'Pedoman Kode Etik Mahasiswa Universitas Telkom', regulation_number: 'PU.009/KMH03/KKA-BKM/2026', version_id: 'TELU_ETIK_MHS_V1', review_status: 'PENDING_LEGAL_APPROVAL' },
  { id: 'E07', ethics_level: 'BERAT', label: 'Perpeloncoan organisasi yang mengakibatkan kekerasan', clause: { locator: '19(4) f', summary: 'Perpeloncoan organisasi yang mengakibatkan kekerasan' }, regulation_title: 'Pedoman Kode Etik Mahasiswa Universitas Telkom', regulation_number: 'PU.009/KMH03/KKA-BKM/2026', version_id: 'TELU_ETIK_MHS_V1', review_status: 'PENDING_LEGAL_APPROVAL' },
]

const FALLBACK_FACTORS = [
  { id: 'MITIGATING_01', kind: 'MITIGATING', label: 'Dampak fisik berupa luka ringan dan/atau dampak psikis ringan', evidence_required: true, clause: { locator: '68(2) a' } },
  { id: 'MITIGATING_02', kind: 'MITIGATING', label: 'Pemaafan korban tanpa tekanan', evidence_required: true, clause: { locator: '68(2) b' } },
  { id: 'MITIGATING_03', kind: 'MITIGATING', label: 'Kesediaan atau realisasi pembiayaan pengobatan korban oleh pelaku', evidence_required: true, clause: { locator: '68(2) c' } },
  { id: 'MITIGATING_04', kind: 'MITIGATING', label: 'Pelaku warga kampus penyandang disabilitas', evidence_required: true, clause: { locator: '68(2) d' } },
  { id: 'MITIGATING_05', kind: 'MITIGATING', label: 'Pelaku berusia anak sesuai hukum', evidence_required: true, clause: { locator: '68(2) e' } },
  { id: 'AGGRAVATING_01', kind: 'AGGRAVATING', label: 'Dampak fisik dan/atau psikis sedang atau berat', evidence_required: true, clause: { locator: '68(3) a' } },
  { id: 'AGGRAVATING_02', kind: 'AGGRAVATING', label: 'Korban meninggal dunia', evidence_required: true, clause: { locator: '68(3) b' } },
  { id: 'AGGRAVATING_03', kind: 'AGGRAVATING', label: 'Kekerasan oleh pelaku lebih dari sekali', evidence_required: true, clause: { locator: '68(3) c' } },
  { id: 'AGGRAVATING_04', kind: 'AGGRAVATING', label: 'Korban lebih dari satu orang', evidence_required: true, clause: { locator: '68(3) d' } },
  { id: 'AGGRAVATING_05', kind: 'AGGRAVATING', label: 'Korban penyandang disabilitas', evidence_required: true, clause: { locator: '68(3) e' } },
  { id: 'AGGRAVATING_06', kind: 'AGGRAVATING', label: 'Korban berusia anak', evidence_required: true, clause: { locator: '68(3) f' } },
  { id: 'AGGRAVATING_07', kind: 'AGGRAVATING', label: 'Pelaku anggota Satgas, pemimpin perguruan tinggi, dosen atau tenaga kependidikan', evidence_required: true, clause: { locator: '68(3) g' } },
]

const FALLBACK_SANCTIONS = [
  { id: 'S001', actor_role: 'MAHASISWA', level: 'RINGAN', label: 'Teguran tertulis', authority: 'PEMIMPIN_PT', track: 'PPKPT', clause: { locator: '75(2) a' } },
  { id: 'S002', actor_role: 'MAHASISWA', level: 'RINGAN', label: 'Permohonan maaf tertulis kepada korban', authority: 'PEMIMPIN_PT', track: 'PPKPT', clause: { locator: '75(2) b' } },
  { id: 'S003', actor_role: 'MAHASISWA', level: 'SEDANG', label: 'Penundaan mengikuti perkuliahan', authority: 'PEMIMPIN_PT', track: 'PPKPT', clause: { locator: '75(3) a' } },
  { id: 'S004', actor_role: 'MAHASISWA', level: 'SEDANG', label: 'Pencabutan beasiswa', authority: 'PEMIMPIN_PT', track: 'PPKPT', clause: { locator: '75(3) b' } },
  { id: 'S005', actor_role: 'MAHASISWA', level: 'SEDANG', label: 'Pengurangan hak lain sesuai peraturan', authority: 'PEMIMPIN_PT', track: 'PPKPT', clause: { locator: '75(3) c' } },
  { id: 'S006', actor_role: 'MAHASISWA', level: 'BERAT', label: 'Pemberhentian tetap sebagai mahasiswa', authority: 'PEMIMPIN_PT', track: 'PPKPT', clause: { locator: '75(4)' } },
  { id: 'S007', actor_role: 'DOSEN_NON_ASN', level: 'RINGAN', label: 'Teguran tertulis', authority: 'PEMIMPIN_PT', track: 'PPKPT', clause: { locator: '74(3) a' } },
  { id: 'S008', actor_role: 'DOSEN_NON_ASN', level: 'RINGAN', label: 'Permohonan maaf tertulis kepada korban', authority: 'PEMIMPIN_PT', track: 'PPKPT', clause: { locator: '74(3) b' } },
  { id: 'S009', actor_role: 'DOSEN_NON_ASN', level: 'SEDANG', label: 'Penurunan jenjang jabatan akademik selama 12 bulan', authority: 'PEMIMPIN_PT', track: 'PPKPT', clause: { locator: '74(4)' } },
  { id: 'S010', actor_role: 'DOSEN_NON_ASN', level: 'BERAT', label: 'Pemberhentian tetap sebagai dosen', authority: 'PEMIMPIN_PT', track: 'PPKPT', clause: { locator: '74(5)' } },
  { id: 'S011', actor_role: 'TENDIK_NON_ASN', level: 'RINGAN', label: 'Teguran tertulis', authority: 'PEMIMPIN_PT', track: 'PPKPT', clause: { locator: '74(3) a' } },
  { id: 'S012', actor_role: 'TENDIK_NON_ASN', level: 'RINGAN', label: 'Permohonan maaf tertulis kepada korban', authority: 'PEMIMPIN_PT', track: 'PPKPT', clause: { locator: '74(3) b' } },
  { id: 'S013', actor_role: 'TENDIK_NON_ASN', level: 'SEDANG', label: 'Penurunan jenjang jabatan fungsional selama 12 bulan', authority: 'PEMIMPIN_PT', track: 'PPKPT', clause: { locator: '74(4)' } },
  { id: 'S014', actor_role: 'TENDIK_NON_ASN', level: 'BERAT', label: 'Pemberhentian tetap sebagai tenaga kependidikan', authority: 'PEMIMPIN_PT', track: 'PPKPT', clause: { locator: '74(5)' } },
  { id: 'S015', actor_role: 'MITRA', level: 'RINGAN', label: 'Teguran tertulis', authority: 'PEMIMPIN_PT', track: 'PPKPT', clause: { locator: '76(2) a' } },
  { id: 'S016', actor_role: 'MITRA', level: 'RINGAN', label: 'Permohonan maaf tertulis kepada korban dan perguruan tinggi', authority: 'PEMIMPIN_PT', track: 'PPKPT', clause: { locator: '76(2) b' } },
  { id: 'S017', actor_role: 'MITRA', level: 'SEDANG', label: 'Penghentian sementara kerja sama', authority: 'PEMIMPIN_PT', track: 'PPKPT', clause: { locator: '76(3)' } },
  { id: 'S018', actor_role: 'MITRA', level: 'BERAT', label: 'Pemutusan kerja sama', authority: 'PEMIMPIN_PT', track: 'PPKPT', clause: { locator: '76(4)' } },
  { id: 'S019', actor_role: 'PEMIMPIN_NON_ASN', level: 'RINGAN', label: 'Teguran tertulis', authority: 'BADAN_PENYELENGGARA', track: 'PPKPT', clause: { locator: '77(3) a' } },
  { id: 'S020', actor_role: 'PEMIMPIN_NON_ASN', level: 'RINGAN', label: 'Permohonan maaf tertulis kepada korban', authority: 'BADAN_PENYELENGGARA', track: 'PPKPT', clause: { locator: '77(3) b' } },
  { id: 'S021', actor_role: 'PEMIMPIN_NON_ASN', level: 'SEDANG', label: 'Penurunan jenjang jabatan akademik 12 bulan', authority: 'BADAN_PENYELENGGARA', track: 'PPKPT', clause: { locator: '77(4)' } },
  { id: 'S022', actor_role: 'PEMIMPIN_NON_ASN', level: 'BERAT', label: 'Pemberhentian tetap sebagai pemimpin perguruan tinggi', authority: 'BADAN_PENYELENGGARA', track: 'PPKPT', clause: { locator: '77(5)' } },
  { id: 'S023', actor_role: 'MAHASISWA', level: 'RINGAN', label: 'Teguran lisan dan tulisan', authority: 'VALIDASI_KEWENANGAN_ETIK', track: 'KODE_ETIK', clause: { locator: '21' } },
  { id: 'S024', actor_role: 'MAHASISWA', level: 'RINGAN', label: 'Permohonan maaf lisan maupun tulisan', authority: 'VALIDASI_KEWENANGAN_ETIK', track: 'KODE_ETIK', clause: { locator: '21' } },
  { id: 'S025', actor_role: 'MAHASISWA', level: 'RINGAN', label: 'Konseling atau pembinaan karakter', authority: 'VALIDASI_KEWENANGAN_ETIK', track: 'KODE_ETIK', clause: { locator: '21' } },
  { id: 'S026', actor_role: 'MAHASISWA', level: 'RINGAN', label: 'Tugas khusus atau video edukasi', authority: 'VALIDASI_KEWENANGAN_ETIK', track: 'KODE_ETIK', clause: { locator: '21' } },
  { id: 'S027', actor_role: 'MAHASISWA', level: 'RINGAN', label: 'Penghapusan 25% poin TAK', authority: 'VALIDASI_KEWENANGAN_ETIK', track: 'KODE_ETIK', clause: { locator: '21' } },
  { id: 'S028', actor_role: 'MAHASISWA', level: 'SEDANG', label: 'Penggantian kerugian', authority: 'VALIDASI_KEWENANGAN_ETIK', track: 'KODE_ETIK', clause: { locator: '22' } },
  { id: 'S029', actor_role: 'MAHASISWA', level: 'SEDANG', label: 'Pembatasan atau pencabutan sementara hak akademik atau kemahasiswaan maksimal satu semester', authority: 'VALIDASI_KEWENANGAN_ETIK', track: 'KODE_ETIK', clause: { locator: '22' } },
  { id: 'S030', actor_role: 'MAHASISWA', level: 'SEDANG', label: 'Pembekuan akses digital sementara', authority: 'VALIDASI_KEWENANGAN_ETIK', track: 'KODE_ETIK', clause: { locator: '22' } },
  { id: 'S031', actor_role: 'MAHASISWA', level: 'SEDANG', label: 'Penundaan hak tugas akhir atau kelulusan', authority: 'VALIDASI_KEWENANGAN_ETIK', track: 'KODE_ETIK', clause: { locator: '22' } },
  { id: 'S032', actor_role: 'MAHASISWA', level: 'SEDANG', label: 'Penghapusan 50% poin TAK', authority: 'VALIDASI_KEWENANGAN_ETIK', track: 'KODE_ETIK', clause: { locator: '22' } },
  { id: 'S033', actor_role: 'MAHASISWA', level: 'BERAT', label: 'Penggantian kerugian', authority: 'VALIDASI_KEWENANGAN_ETIK', track: 'KODE_ETIK', clause: { locator: '23' } },
  { id: 'S034', actor_role: 'MAHASISWA', level: 'BERAT', label: 'Skorsing satu sampai dua semester', authority: 'VALIDASI_KEWENANGAN_ETIK', track: 'KODE_ETIK', clause: { locator: '23' } },
  { id: 'S035', actor_role: 'MAHASISWA', level: 'BERAT', label: 'Pemberhentian tetap', authority: 'VALIDASI_KEWENANGAN_ETIK', track: 'KODE_ETIK', clause: { locator: '23' } },
]

const FALLBACK_FOLLOWUPS = [
  { id: 'R01', outcome: 'TIDAK_TERBUKTI', label: 'Pemulihan nama baik terlapor', clause: { locator: '67(2) a' } },
  { id: 'R02', outcome: 'TIDAK_TERBUKTI', label: 'Keberlanjutan pendidikan atau pekerjaan terlapor', clause: { locator: '67(2) b' } },
  { id: 'R03', outcome: 'TIDAK_TERBUKTI', label: 'Pemulihan psikis terlapor', clause: { locator: '67(2) c' } },
  { id: 'R04', outcome: 'TERBUKTI', label: 'Sanksi administratif', clause: { locator: '67(3) a' } },
  { id: 'R05', outcome: 'TERBUKTI', label: 'Pendampingan, pelindungan atau pemulihan korban atau saksi', clause: { locator: '67(3) b' } },
  { id: 'R06', outcome: 'TERBUKTI', label: 'Keberlanjutan pendidikan atau pekerjaan korban', clause: { locator: '67(3) c' } },
  { id: 'R07', outcome: 'TERBUKTI', label: 'Konseling pencegahan keberulangan', clause: { locator: '67(3) d' } },
  { id: 'R08', outcome: 'TERBUKTI', label: 'Pembatalan kebijakan yang mengandung kekerasan', clause: { locator: '67(3) e' } },
]

async function fetchMasterList(path, fallback) {
  if (useMock) return mockResponse(fallback, 100)
  try {
    const result = await apiRequest(path)
    return result.items || []
  } catch (error) {
    // Jangan sembunyikan 401/403, tetapi sediakan fallback untuk gangguan sementara.
    if (error?.status === 401 || error?.status === 403) throw error
    return fallback
  }
}

// getViolationCatalog mengambil katalog jenis dugaan beserta landasan hukum
// dari endpoint publik (#1/#2). Tanpa sesi — aman dipanggil form portal.
export async function getViolationCatalog() {
  if (useMock) return mockResponse(FALLBACK_VIOLATIONS, 250)
  const result = await apiRequest('/api/public/violations')
  return result.items || []
}

export async function getViolations() {
  return fetchMasterList('/api/master/violations', FALLBACK_VIOLATIONS)
}

export async function getEthicsViolations() {
  return fetchMasterList('/api/master/ethics-violations', FALLBACK_ETHICS)
}

export async function getFactors(kind = '') {
  const query = kind ? `?kind=${encodeURIComponent(kind)}` : ''
  const fallback = kind ? FALLBACK_FACTORS.filter((item) => item.kind === kind) : FALLBACK_FACTORS
  return fetchMasterList(`/api/master/factors${query}`, fallback)
}

export async function getSanctions({ actor_role: actorRole = '', track = '', level = '' } = {}) {
  const query = new URLSearchParams()
  if (actorRole) query.set('actor_role', actorRole)
  if (track) query.set('track', track)
  if (level) query.set('level', level)
  const suffix = query.toString() ? `?${query}` : ''
  const fallback = FALLBACK_SANCTIONS.filter((item) =>
    (!actorRole || item.actor_role === actorRole) &&
    (!track || item.track === track) &&
    (!level || item.level === level))
  return fetchMasterList(`/api/master/sanctions${suffix}`, fallback)
}

export async function getFollowups(outcome = '') {
  const query = outcome ? `?outcome=${encodeURIComponent(outcome)}` : ''
  const fallback = outcome ? FALLBACK_FOLLOWUPS.filter((item) => item.outcome === outcome) : FALLBACK_FOLLOWUPS
  return fetchMasterList(`/api/master/followups${query}`, fallback)
}

export { FALLBACK_ETHICS, FALLBACK_FACTORS, FALLBACK_FOLLOWUPS, FALLBACK_SANCTIONS }
