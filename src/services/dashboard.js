import { apiRequest } from './apiClient'
import { mockResponse } from './mock'
const useMock = import.meta.env.VITE_USE_MOCK !== 'false'
const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const statusLabels = {
  DILAPORKAN: 'Dilaporkan',
  PERLU_DILENGKAPI: 'Perlu dilengkapi',
  PENELAAHAN: 'Penelaahan',
  PEMERIKSAAN: 'Pemeriksaan',
  REKOMENDASI: 'Menunggu keputusan',
  KEPUTUSAN: 'Keputusan',
  PEMANTAUAN: 'Pemantauan',
  SELESAI: 'Selesai',
}
const violationLabels = {
  FISIK: 'Fisik',
  PSIKIS: 'Psikis',
  PERUNDUNGAN: 'Perundungan',
  SEKSUAL: 'Seksual',
  DISKRIMINASI_INTOLERANSI: 'Diskriminasi dan intoleransi',
  KEBIJAKAN_KEKERASAN: 'Kebijakan yang mengandung kekerasan',
}
const categoryLabels = {
  MAHASISWA: 'Mahasiswa',
  DOSEN: 'Dosen',
  TENAGA_KEPENDIDIKAN: 'Tenaga kependidikan',
  LAINNYA: 'Lainnya',
}
const channelLabels = { PORTAL: 'Portal', HOTLINE: 'Hotline', RUJUKAN: 'Rujukan unit', TATAP_MUKA: 'Tatap muka' }
const severityLabels = { RINGAN: 'Ringan', SEDANG: 'Sedang', BERAT: 'Berat' }

function mapBuckets(buckets = [], labels = {}) {
  return buckets.map((bucket) => ({ label: labels[bucket.label] || bucket.label, count: Number(bucket.count) }))
}

function mapMonthlyTrend(trend = []) {
  const counts = Array(12).fill(0)
  for (const item of trend) {
    const month = Number(item.month.slice(5, 7))
    if (month >= 1 && month <= 12) counts[month - 1] = Number(item.count)
  }
  return counts
}

function decisionCounts(byStatus = []) {
  const counts = Object.fromEntries(byStatus.map((bucket) => [bucket.label, Number(bucket.count)]))
  const inProgress = ['DILAPORKAN', 'PERLU_DILENGKAPI', 'PENELAAHAN', 'PEMERIKSAAN']
    .reduce((sum, status) => sum + (counts[status] || 0), 0)
  return {
    inProgress,
    awaitingDecision: counts.REKOMENDASI || 0,
    decided: ['KEPUTUSAN', 'PEMANTAUAN', 'SELESAI'].reduce((sum, status) => sum + (counts[status] || 0), 0),
  }
}

function deadlineTotals(deadlines = {}) {
  return {
    nearDeadline: Number(deadlines.review?.approaching || 0) + Number(deadlines.exam?.approaching || 0),
    overdue: Number(deadlines.review?.overdue || 0) + Number(deadlines.exam?.overdue || 0),
  }
}

const mockDistribution = {
  monthly: [2, 1, 2, 1, 2, 1, 2, 1, 2, 1],
  status: [
    { label: 'Dalam penanganan', count: 8 },
    { label: 'Menunggu keputusan', count: 1 },
    { label: 'Sanksi diputuskan', count: 1 },
    { label: 'Tidak terbukti / ditutup', count: 5 },
  ],
  violations: [
    { label: 'Seksual', count: 3 },
    { label: 'Psikis', count: 4 },
    { label: 'Perundungan', count: 4 },
    { label: 'Fisik', count: 3 },
    { label: 'Diskriminasi', count: 1 },
  ],
  deadlines: { nearDeadline: 2, overdue: 1 },
}

const mockWorkload = {
  me: 5,
  byOfficer: [
    { label: 'Satgas A', count: 5 },
    { label: 'Satgas B', count: 4 },
    { label: 'Satgas C', count: 4 },
  ],
}

let workloadCache = { at: 0, promise: null }

export async function getDashboardSummary() {
  if (useMock) return mockResponse({ total: 15, verification: 1, monthly: mockDistribution.monthly })
  const query = new URLSearchParams({ period: 'year' }).toString()
  const summary = await apiRequest(`/api/dashboard/summary?${query}`)
  const byStatus = Object.fromEntries(summary.by_status.map((bucket) => [bucket.label, Number(bucket.count)]))
  return {
    total: Number(summary.total_cases),
    verification: byStatus.DILAPORKAN || 0,
    monthly: mapMonthlyTrend(summary.monthly_trend),
  }
}

export async function getDashboardDistribution() {
  if (useMock) return mockResponse(mockDistribution)
  const query = new URLSearchParams({ period: 'year' }).toString()
  const distribution = await apiRequest(`/api/dashboard/distribution?${query}`)
  return {
    status: mapBuckets(distribution.by_status, statusLabels),
    violations: mapBuckets(distribution.by_violation_type, violationLabels),
    deadlines: deadlineTotals(distribution.deadlines),
  }
}

// Endpoint workload mengirim seluruh Satgas aktif (termasuk yang 0 kasus).
// Cache singkat mencegah request ganda saat dashboard memuat beberapa bagian
// sekaligus; `fresh` dipakai setelah aksi yang mengubah penugasan.
export async function getDashboardWorkload({ fresh = false } = {}) {
  if (useMock) return mockResponse(mockWorkload)
  if (fresh) workloadCache = { at: 0, promise: null }
  if (!workloadCache.promise || Date.now() - workloadCache.at > 5000) {
    workloadCache = {
      at: Date.now(),
      promise: apiRequest('/api/dashboard/workload').then((workload) => ({
        me: Number(workload.me?.active_cases || 0),
        byOfficer: (workload.by_officer || []).map((officer) => ({
          label: officer.officer_name,
          count: Number(officer.active_cases),
        })),
      })).catch((error) => {
        workloadCache = { at: 0, promise: null }
        throw error
      }),
    }
  }
  return workloadCache.promise
}

export async function getOfficialDashboardSummary(period = 'year') {
  if (!useMock) {
    const query = new URLSearchParams({ period }).toString()
    const summary = await apiRequest(`/api/dashboard/summary?${query}`)
    const counts = decisionCounts(summary.by_status)
    return {
      total: Number(summary.total_cases),
      ...counts,
      monthlyCases: mapMonthlyTrend(summary.monthly_trend),
    }
  }
  const multiplier = period === 'month' ? 0.35 : period === 'semester' ? 0.7 : 1
  const monthlyCases = [1, 1, 1, 2, 1, 2, 2, 2, 2, 1].map((value) => Math.max(0, Math.round(value * multiplier)))
  const summaries = {
    month: { total: 4, inProgress: 2, awaitingDecision: 1, decided: 1, notProven: 0, averageResolutionDays: 42, nearDeadline: 1, overdue: 0 },
    semester: { total: 10, inProgress: 5, awaitingDecision: 1, decided: 3, notProven: 1, averageResolutionDays: 44, nearDeadline: 2, overdue: 1 },
    year: { total: 15, inProgress: 8, awaitingDecision: 1, decided: 5, notProven: 1, averageResolutionDays: 46, nearDeadline: 6, overdue: 2 },
  }
  return mockResponse({ ...(summaries[period] || summaries.year), monthlyCases })
}

export async function getOfficialDashboardDistribution(period = 'year') {
  if (!useMock) {
    const query = new URLSearchParams({ period }).toString()
    const result = await apiRequest(`/api/dashboard/distribution?${query}`)
    return {
      months: monthLabels,
      statuses: mapBuckets(result.by_status, statusLabels),
      violenceTypes: mapBuckets(result.by_violation_type, violationLabels),
      channels: mapBuckets(result.by_channel, channelLabels),
      faculties: mapBuckets(result.by_faculty),
      reportedCategories: mapBuckets(result.by_reported_category, categoryLabels),
      sanctions: mapBuckets(result.by_sanction_severity, severityLabels),
      stageDurations: result.average_stage_days.map((stage) => ({ label: stage.stage, days: Number(stage.average_days) })),
      deadlines: deadlineTotals(result.deadlines),
    }
  }
  const multiplier = period === 'month' ? 0.35 : period === 'semester' ? 0.7 : 1
  const scaled = (values) => values.map((value) => Math.max(0, Math.round(value * multiplier)))
  return mockResponse({
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt'],
    monthlyCases: scaled([1, 1, 1, 2, 1, 2, 2, 2, 2, 1]),
    statuses: period === 'month'
      ? [
          { label: 'Dalam penanganan', count: 2 },
          { label: 'Menunggu keputusan', count: 1 },
          { label: 'Sanksi diputuskan', count: 1 },
          { label: 'Tidak terbukti / ditutup', count: 0 },
        ]
      : period === 'semester'
        ? [
            { label: 'Dalam penanganan', count: 5 },
            { label: 'Menunggu keputusan', count: 1 },
            { label: 'Sanksi diputuskan', count: 3 },
            { label: 'Tidak terbukti / ditutup', count: 1 },
          ]
        : [
            { label: 'Dalam penanganan', count: 8 },
            { label: 'Menunggu keputusan', count: 1 },
            { label: 'Sanksi diputuskan', count: 5 },
            { label: 'Tidak terbukti / ditutup', count: 1 },
          ],
    violenceTypes: [
      { label: 'Seksual', count: period === 'year' ? 3 : 1 },
      { label: 'Psikis', count: period === 'year' ? 4 : 1 },
      { label: 'Perundungan', count: period === 'year' ? 4 : 1 },
      { label: 'Fisik', count: period === 'year' ? 3 : 1 },
      { label: 'Diskriminasi', count: period === 'year' ? 1 : 0 },
    ],
    channels: [
      { label: 'Portal', count: period === 'year' ? 6 : 2 },
      { label: 'Hotline', count: period === 'year' ? 4 : 1 },
      { label: 'Rujukan unit', count: period === 'year' ? 3 : 1 },
      { label: 'Tatap muka', count: period === 'year' ? 2 : 1 },
    ],
    faculties: [
      { label: 'Fak. Informatika', count: 4 },
      { label: 'Fak. Teknik Elektro', count: 3 },
      { label: 'Fak. Ekonomi Bisnis', count: 3 },
      { label: 'Fak. Rekayasa Industri', count: 2 },
      { label: 'Direktorat / unit', count: 2 },
      { label: 'Lainnya', count: 1 },
    ],
    reportedCategories: [
      { label: 'Mahasiswa', count: period === 'year' ? 8 : 3 },
      { label: 'Dosen', count: period === 'year' ? 4 : 1 },
      { label: 'Tenaga kependidikan', count: period === 'year' ? 2 : 1 },
      { label: 'Tidak diketahui', count: period === 'year' ? 1 : 0 },
    ],
    sanctions: [
      { label: 'Ringan', count: period === 'year' ? 2 : 1 },
      { label: 'Sedang', count: period === 'year' ? 3 : 1 },
      { label: 'Berat', count: period === 'year' ? 1 : 0 },
    ],
    stageDurations: [
      { label: 'Penelaahan (maks 7)', days: 5, max: 7 },
      { label: 'Pemeriksaan (maks 30)', days: 24, max: 30 },
      { label: 'Keputusan pejabat', days: 11, max: null },
    ],
  })
}
