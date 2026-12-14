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

// getViolationCatalog mengambil katalog jenis dugaan beserta landasan hukum
// dari endpoint publik (#1/#2). Tanpa sesi — aman dipanggil form portal.
export async function getViolationCatalog() {
  if (useMock) return mockResponse(FALLBACK_VIOLATIONS, 250)
  const result = await apiRequest('/api/public/violations')
  return result.items || []
}
