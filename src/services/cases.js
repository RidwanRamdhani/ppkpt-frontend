import { apiRequest } from './apiClient'
import { mockResponse } from './mock'

const useMock = import.meta.env.VITE_USE_MOCK !== 'false'
const violenceLabels = {
  FISIK: 'Fisik',
  PSIKIS: 'Psikis',
  PERUNDUNGAN: 'Perundungan',
  SEKSUAL: 'Seksual',
  DISKRIMINASI: 'Diskriminasi dan intoleransi',
  KEBIJAKAN: 'Kebijakan yang mengandung kekerasan',
}
const violenceCodes = Object.fromEntries(Object.entries(violenceLabels).map(([code, label]) => [label, code]))
const channelLabels = { PORTAL: 'Portal', HOTLINE: 'Hotline', TATAP_MUKA: 'Tatap muka', RUJUKAN: 'Rujukan unit' }
const channelCodes = Object.fromEntries(Object.entries(channelLabels).map(([code, label]) => [label, code]))
const categoryCodes = {
  Mahasiswa: 'MAHASISWA',
  Dosen: 'DOSEN',
  'Tenaga kependidikan': 'TENAGA_KEPENDIDIKAN',
  Lainnya: 'LAINNYA',
}
const genderCodes = { Perempuan: 'PEREMPUAN', 'Laki-laki': 'LAKI_LAKI', Lainnya: 'LAINNYA' }
const genderLabels = Object.fromEntries(Object.entries(genderCodes).map(([label, code]) => [code, label]))
const decisionLabels = { SANKSI: 'Sanksi sesuai rekomendasi', TIDAK_TERBUKTI: 'Tidak terbukti' }
const decisionCodes = Object.fromEntries(Object.entries(decisionLabels).map(([code, label]) => [label, code]))
const recommendationLabels = { ADMINISTRATIF: 'Administratif', AKADEMIK: 'Akademik', KEPEGAWAIAN: 'Kepegawaian' }
const recommendationCodes = Object.fromEntries(Object.entries(recommendationLabels).map(([code, label]) => [label, code]))
const severityLabels = { RINGAN: 'Ringan', SEDANG: 'Sedang', BERAT: 'Berat' }
const severityCodes = Object.fromEntries(Object.entries(severityLabels).map(([code, label]) => [label, code]))
const referralLabels = { PSIKOLOGIS: 'Psikologis', HUKUM: 'Hukum', MEDIS: 'Medis', PERLINDUNGAN: 'Perlindungan' }
const referralCodes = Object.fromEntries(Object.entries(referralLabels).map(([code, label]) => [label, code]))
const recoveryLabels = { PEMANTAUAN: 'Pemantauan', EVALUASI: 'Evaluasi', PENCEGAHAN: 'Pencegahan' }
const recoveryCodes = Object.fromEntries(Object.entries(recoveryLabels).map(([code, label]) => [label, code]))

function displayDate(value) {
  return value ? String(value).slice(0, 10) : ''
}

const DAY_MS = 24 * 60 * 60 * 1000

function mockDeadline(status, daysLeft) {
  if (!['PENELAAHAN', 'PEMERIKSAAN'].includes(status) || daysLeft == null) return null
  return {
    due_at: new Date(Date.now() + Number(daysLeft) * DAY_MS).toISOString(),
    days_left: Number(daysLeft),
    state: daysLeft < 0 ? 'MELEWATI' : daysLeft <= (status === 'PEMERIKSAAN' ? 7 : 2) ? 'MENDEKATI' : 'NORMAL',
  }
}

function memberName(member) {
  return member?.name || ''
}

function reportInputPerson(person = {}) {
  return {
    name: person.name || '',
    gender: genderCodes[person.gender] || person.gender || '',
    category: categoryCodes[person.status] || person.category || '',
    id_number: person.identity || '',
    institution: person.institution || person.campus || '',
    faculty: person.faculty || '',
    program: person.program || '',
    contact: person.contact || '',
    relation_to_other: person.relation || '',
  }
}

function normalizeDecision(decision) {
  if (!decision) return null
  const outcome = decisionLabels[decision.decision_type] || decision.outcome || decision.decision_type
  return {
    ...decision,
    outcome,
    date: displayDate(decision.decided_at || decision.date),
    officer: memberName(decision.official) || decision.officer || '—',
    sanctionDetail: decision.sanction_detail || '',
    followUp: decision.status === 'SELESAI' ? 'Kasus ditutup' : decision.status === 'PEMANTAUAN' ? 'Pemantauan sanksi' : '',
  }
}

function normalizeListItem(item) {
  const violationTypes = (item.violation_types || []).map((code) => violenceLabels[code] || code)
  return {
    ...item,
    id: String(item.id),
    caseNumber: item.case_number,
    violationTypes,
    violationType: violationTypes.join(', ') || 'Belum ditentukan',
    channel: channelLabels[item.channel] || item.channel,
    assignedTo: memberName(item.assigned_to) || null,
    daysLeft: item.deadline?.days_left ?? null,
    createdAt: displayDate(item.created_at),
    recommendationSubmitted: item.conclusion?.submission_status === 'DIAJUKAN',
    recommendationSubmittedAt: displayDate(item.conclusion?.submitted_at),
    conclusionResult: item.conclusion?.result || '',
    severity: '',
    decision: normalizeDecision({ ...item.decision, status: item.status }),
  }
}

function caseQuery(filters = {}) {
  const query = new URLSearchParams()
  const values = {
    q: filters.search,
    status: filters.status,
    violation_type: violenceCodes[filters.violationType] || filters.violationType,
    channel: channelCodes[filters.channel] || filters.channel,
    page: filters.page || 1,
    page_size: filters.pageSize || 10,
    assigned: filters.assigned,
    needs_action: filters.needsAction,
  }
  if (filters.date) {
    values.date_from = filters.date
    values.date_to = filters.date
  }
  for (const [key, value] of Object.entries(values)) {
    if (value !== '' && value != null) query.set(key, String(value))
  }
  return query
}

function normalizeDetail(detail) {
  if (!detail.case_number) return detail
  const violationTypes = (detail.violation_types || []).map((code) => violenceLabels[code] || code)
  const parties = (detail.parties || []).map((party) => ({
    ...party,
    id: String(party.id),
    partyType: party.party_type,
    identity: party.id_number,
    status: Object.entries(categoryCodes).find(([, code]) => code === party.category)?.[0] || party.category || '',
    relation: party.relation_to_other || '',
  }))
  const victim = parties.find((party) => party.partyType === 'KORBAN') || {}
  const reportedPerson = parties.find((party) => party.partyType === 'TERLAPOR') || {}
  const reporter = detail.reporter || {}
  const latestVerification = detail.verifications?.[detail.verifications.length - 1]
  const reviewNote = detail.review_note || {}
  const latestRecovery = detail.recoveries?.[detail.recoveries.length - 1]
  const latestDelivery = detail.deliveries?.[detail.deliveries.length - 1]
  const conclusionRecommendations = (detail.recommendations || []).map((item) => ({
    ...item,
    category: recommendationLabels[item.category] || item.category,
    severity: severityLabels[item.severity] || item.severity,
  }))

  return {
    ...detail,
    id: String(detail.id),
    caseNumber: detail.case_number,
    parties,
    reporterIsVictim: detail.reporter_is_victim,
    reporterConfidential: detail.reporter_confidential,
    referralUnit: detail.referral_unit,
    chronology: detail.chronology,
    additionalDescription: detail.additional_description,
    reportedElsewhere: detail.reported_elsewhere,
    reportedTo: detail.reported_to,
    expectation: detail.expectation,
    violationTypes,
    violationType: violationTypes.join(', ') || 'Belum ditentukan',
    legalBasis: detail.legal_basis || [],
    evidenceLinks: (detail.evidence_links || []).map((link) => ({
      ...link,
      note: link.note || '',
    })),
    witnesses: (detail.witnesses || []).map((witness) => ({
      ...witness,
      contact: witness.contact || '',
      involvement: witness.involvement || '',
      note: witness.note || '',
    })),
    channel: channelLabels[detail.channel] || detail.channel,
    assignedTo: detail.assigned_to ? { ...detail.assigned_to, id: String(detail.assigned_to.id) } : null,
    createdAt: displayDate(detail.created_at),
    daysLeft: detail.deadline?.days_left ?? null,
    caseCondition: detail.case_condition || 'TIDAK_DARURAT',
    reporter: {
      ...reporter,
      gender: genderLabels[reporter.gender] || reporter.gender,
      status: Object.entries(categoryCodes).find(([, code]) => code === reporter.category)?.[0] || reporter.category || '',
      identity: reporter.id_number || '',
      whatsapp: reporter.phone || '',
    },
    victim: {
      ...victim,
      gender: genderLabels[victim.gender] || victim.gender,
      identity: victim.id_number || '',
      relation: victim.relation || '',
    },
    reportedPerson: {
      ...reportedPerson,
      gender: genderLabels[reportedPerson.gender] || reportedPerson.gender,
      identity: reportedPerson.id_number || '',
      relation: reportedPerson.relation || '',
    },
    incidents: (detail.incidents || []).map((incident) => ({
      ...incident,
      dateStart: incident.date_start,
      dateEnd: incident.date_end || '',
    })),
    evidences: (detail.evidences || []).map((evidence) => ({
      ...evidence,
      originalName: evidence.original_name,
      mimeType: evidence.mime_type,
      sizeBytes: evidence.size_bytes,
      uploadedBy: memberName(evidence.uploaded_by) || '—',
      uploadedAt: displayDate(evidence.uploaded_at),
    })),
    verification: {
      checks: [],
      result: latestVerification?.result || '',
      note: latestVerification?.note_for_reporter || '',
      violationType: violationTypes[0] || '',
    },
    review: {
      summary: [reviewNote.victim_identified, reviewNote.witness_identified, reviewNote.initial_evidence_note].filter(Boolean).join('\n'),
      sessions: (detail.sessions || []).map((session) => ({
        id: String(session.id),
        date: session.session_date,
        party: session.participants?.map((participant) => participant.party_name).filter(Boolean).join(', ') || '—',
        reviewer: session.examiner?.name || '—',
        summary: session.summary,
        participants: session.participants,
      })),
      examDueDays: detail.deadline?.days_left ?? null,
    },
    referrals: (detail.referrals || []).map((referral) => ({
      id: String(referral.id),
      service: referralLabels[referral.service_type] || referral.service_type,
      organization: referral.institution,
      status: referral.follow_up_status === 'DIAJUKAN' ? 'Diajukan' : referral.follow_up_status === 'DIPROSES' ? 'Diproses' : referral.follow_up_status === 'SELESAI' ? 'Selesai' : referral.follow_up_status,
      createdAt: referral.referral_date,
      note: referral.notes,
    })),
    recovery: latestRecovery ? {
      status: recoveryLabels[latestRecovery.type] || latestRecovery.type,
      note: latestRecovery.note,
      date: displayDate(latestRecovery.recorded_at),
    } : { status: 'Pemantauan', note: '', date: '' },
    conclusion: {
      result: detail.conclusion?.result || '',
      category: conclusionRecommendations[0]?.category || '',
      severity: conclusionRecommendations[0]?.severity || '',
      basis: detail.conclusion?.summary || '',
      submitted: detail.conclusion?.submission_status === 'DIAJUKAN',
      recommendations: conclusionRecommendations,
    },
    delivery: latestDelivery ? {
      date: latestDelivery.delivered_at,
      recipient: latestDelivery.delivered_to,
      method: latestDelivery.note,
      nameRestored: latestDelivery.name_restored,
    } : null,
    decision: normalizeDecision(detail.decision),
    history: (detail.status_history || []).map((event) => ({
      action: `${event.from_status || 'Laporan'} → ${event.to_status}`,
      actor: memberName(event.changed_by) || 'Sistem',
      at: event.changed_at,
    })),
  }
}

const mockCases = [
  { id: '20481735', caseNumber: '20481735', violationType: 'Seksual', channel: 'Portal', status: 'DILAPORKAN', assignedTo: null, daysLeft: 5 },
  { id: '20481701', caseNumber: '20481701', violationType: 'Psikis', channel: 'Hotline', status: 'PENELAAHAN', assignedTo: 'Satgas C', daysLeft: 3 },
  { id: '20481622', caseNumber: '20481622', violationType: 'Perundungan', channel: 'Rujukan unit', status: 'PEMERIKSAAN', assignedTo: 'Satgas B', daysLeft: -3 },
  { id: '20481590', caseNumber: '20481590', violationType: 'Perundungan', channel: 'Rujukan unit', status: 'PEMERIKSAAN', assignedTo: 'Satgas B', daysLeft: 9 },
  { id: '20481411', caseNumber: '20481411', violationType: 'Fisik', channel: 'Portal', status: 'SELESAI', assignedTo: 'Satgas A', daysLeft: null },
  { id: '20481333', caseNumber: '20481333', violationType: 'Psikis', channel: 'Tatap muka', status: 'PERLU_DILENGKAPI', assignedTo: 'Satgas A', daysLeft: 4 },
  { id: '20481290', caseNumber: '20481290', violationType: 'Diskriminasi dan intoleransi', channel: 'Portal', status: 'REKOMENDASI', assignedTo: 'Satgas C', daysLeft: 2 },
  { id: '20481277', caseNumber: '20481277', violationType: 'Seksual', channel: 'Hotline', status: 'PEMERIKSAAN', assignedTo: 'Satgas A', daysLeft: 18 },
  { id: '20481144', caseNumber: '20481144', violationType: 'Fisik', channel: 'Rujukan unit', status: 'PENELAAHAN', assignedTo: 'Satgas B', daysLeft: 6 },
  { id: '20481098', caseNumber: '20481098', violationType: 'Psikis', channel: 'Portal', status: 'KEPUTUSAN', assignedTo: 'Satgas C', daysLeft: null },
  { id: '20481031', caseNumber: '20481031', violationType: 'Perundungan', channel: 'Tatap muka', status: 'PEMANTAUAN', assignedTo: 'Satgas A', daysLeft: null },
  { id: '20480987', caseNumber: '20480987', violationType: 'Seksual', channel: 'Portal', status: 'SELESAI', assignedTo: 'Satgas A', daysLeft: null },
  { id: '20480812', caseNumber: '20480812', violationType: 'Perundungan', channel: 'Hotline', status: 'SELESAI', assignedTo: 'Satgas B', daysLeft: null },
  { id: '20480655', caseNumber: '20480655', violationType: 'Fisik', channel: 'Rujukan unit', status: 'SELESAI', assignedTo: 'Satgas C', daysLeft: null },
  { id: '20480547', caseNumber: '20480547', violationType: 'Psikis', channel: 'Portal', status: 'PENELAAHAN', assignedTo: null, daysLeft: 2 },
]
let cases = [...mockCases]
let nextCaseNumber = 20481842
const caseDetails = new Map()

function createCaseDetail(record) {
  const hasRecommendation = ['REKOMENDASI', 'KEPUTUSAN', 'PEMANTAUAN', 'SELESAI'].includes(record.status)
  const hasDecision = ['KEPUTUSAN', 'PEMANTAUAN', 'SELESAI'].includes(record.status)
  const history = [
    { action: 'Laporan diterima', actor: 'Sistem', at: '2026-10-02T08:15:00.000Z' },
    { action: 'Kasus diambil', actor: record.assignedTo || 'Belum ditugaskan', at: '2026-10-13T09:20:00.000Z' },
  ]
  return {
    ...record,
    createdAt: '2026-10-02',
    deadline: mockDeadline(record.status, record.daysLeft),
    reporter: { name: 'Rina Pelapor', age: 21, gender: 'Perempuan', status: 'Mahasiswa', identity: '1301230001', faculty: 'Informatika / S1 Informatika', whatsapp: '0812xxxxxx01', email: 'rina@example.test' },
    victim: { name: 'Dina Korban', gender: 'Perempuan', status: 'Mahasiswa', faculty: 'Informatika / S1 Informatika', contact: '0813xxxxxx02', relation: 'Teman satu kelas' },
    reportedPerson: { name: 'Budi Terlapor', status: 'Mahasiswa', identity: '1301220099', faculty: 'Informatika / S1 Informatika', relation: 'Teman satu kelas' },
    incidents: [{ dateStart: '2026-09-15', dateEnd: '2026-09-18', location: 'Gedung Fakultas, lantai 3', description: 'Korban mengalami tindakan yang tidak diinginkan berulang kali selama kegiatan kelompok. Kejadian dirasakan mengganggu aktivitas belajar.' }],
    chronology: 'Laporan diterima melalui portal dengan uraian kronologi yang disampaikan pelapor.',
    additionalDescription: '',
    reportedElsewhere: false,
    violationTypes: [record.violationType],
    evidences: record.id === '20481590' ? [
      { id: 'evidence-1', originalName: 'Tangkapan layar percakapan.png', mimeType: 'image/png', sizeBytes: 2100000, uploadedBy: 'Pelapor', uploadedAt: '13/10/2026' },
      { id: 'evidence-2', originalName: 'Rekaman suara saksi.pdf', mimeType: 'application/pdf', sizeBytes: 600000, uploadedBy: 'Satgas B', uploadedAt: '06/10/2026' },
      { id: 'evidence-3', originalName: 'Surat keterangan konseling.pdf', mimeType: 'application/pdf', sizeBytes: 900000, uploadedBy: 'Satgas A', uploadedAt: '02/10/2026' },
    ] : hasRecommendation ? [
      { id: `bai-${record.id}`, originalName: 'Berita Acara Investigasi.pdf', mimeType: 'application/pdf', sizeBytes: 1200000, uploadedBy: record.assignedTo || 'Satgas A', uploadedAt: '04/10/2026', category: 'BAI' },
      { id: `attachment-${record.id}`, originalName: 'Lampiran pemeriksaan.pdf', mimeType: 'application/pdf', sizeBytes: 800000, uploadedBy: record.assignedTo || 'Satgas A', uploadedAt: '04/10/2026', category: 'LAMPIRAN' },
    ] : [],
    verification: { checks: [], result: '', note: '', violationType: record.violationType },
    review: { summary: '', sessions: [], examDueDays: record.daysLeft },
    caseCondition: 'TIDAK_DARURAT',
    referrals: [],
    recovery: { status: 'Belum dipantau', note: '' },
    recoveries: [],
    conclusion: hasRecommendation
      ? { result: record.status === 'KEPUTUSAN' && record.id === '20481098' ? 'TIDAK_TERBUKTI' : 'TERBUKTI', category: 'Administratif', severity: 'Sedang', basis: 'Berdasarkan hasil penelaahan dan sesi pemeriksaan, Satgas menilai keterangan para pihak dan bukti yang dilampirkan saling bersesuaian.', submitted: true }
      : { result: '', category: '', severity: '', basis: '', submitted: false },
    decision: hasDecision ? {
      outcome: record.id === '20481098' ? 'Tidak terbukti' : 'Sanksi sesuai rekomendasi',
      date: '2026-10-15',
      officer: 'Pejabat',
      followUp: record.id === '20481098' ? 'Kasus ditutup' : 'Pemantauan sanksi',
    } : null,
    delivery: null,
    history,
  }
}

function getMutableCaseDetail(id) {
  if (!caseDetails.has(id)) {
    const record = cases.find((item) => item.id === id) || { id, caseNumber: id, status: 'PENELAAHAN', assignedTo: null, channel: 'Portal', violationType: 'Belum diverifikasi', daysLeft: 7 }
    caseDetails.set(id, createCaseDetail(record))
  }
  return caseDetails.get(id)
}

function addActivity(detail, action, actor = detail.assignedTo || 'Satgas A') {
  detail.history.unshift({ action, actor, at: new Date().toISOString() })
}

async function updateMockCase(id, updater) {
  const detail = getMutableCaseDetail(id)
  updater(detail)
  return mockResponse(detail, 350)
}

export async function getCases(filters = {}) {
  if (!useMock) {
    const query = caseQuery(filters).toString()
    const result = await apiRequest(`/api/cases?${query}`)
    return { ...result, items: result.items.map(normalizeListItem), total: Number(result.total) }
  }

  const { search = '', status = '', violationType = '', channel = '', assigned = '', page = 1, pageSize = 10 } = filters
  const filtered = cases.filter((item) =>
    item.caseNumber.includes(search) &&
    (!status || item.status === status) &&
    (!violationType || item.violationType === violationType) &&
    (!channel || item.channel === channel) &&
    (!assigned || (assigned === 'none' ? !item.assignedTo : assigned === 'me' ? item.assignedTo === 'Satgas A' : true)),
  )
  const start = (Number(page) - 1) * Number(pageSize)
  const items = filtered.slice(start, start + Number(pageSize)).map((item) => ({
    ...item,
    deadline: mockDeadline(item.status, item.daysLeft),
  }))
  return mockResponse({ items, total: filtered.length })
}

export async function getOfficialCases(filters = {}) {
  if (!useMock) {
    const view = filters.view || 'all'
    const page = Number(filters.page || 1)
    const pageSize = Number(filters.pageSize || 10)
    const viewStatuses = {
      pending: ['REKOMENDASI'],
      decided: ['KEPUTUSAN', 'PEMANTAUAN', 'SELESAI'],
      'in-progress': ['DILAPORKAN', 'PERLU_DILENGKAPI', 'PENELAAHAN', 'PEMERIKSAAN'],
    }[view]

    if (!viewStatuses) {
      const query = caseQuery(filters).toString()
      const result = await apiRequest(`/api/cases?${query}`)
      return { ...result, items: result.items.map(normalizeListItem), total: Number(result.total) }
    }

    const statuses = filters.status
      ? viewStatuses.includes(filters.status) ? [filters.status] : []
      : viewStatuses
    const pages = await Promise.all(statuses.map(async (status) => {
      const items = []
      let currentPage = 1
      let total = 0
      do {
        const query = caseQuery({ ...filters, status, page: currentPage, pageSize: 50 }).toString()
        const result = await apiRequest(`/api/cases?${query}`)
        items.push(...result.items)
        total = Number(result.total)
        currentPage += 1
      } while (items.length < total)
      return items
    }))
    let items = pages.flat().filter((item) => view !== 'decided' || item.decision)
    items.sort((left, right) => right.created_at.localeCompare(left.created_at))
    const total = items.length
    const start = (page - 1) * pageSize
    return { items: items.slice(start, start + pageSize).map(normalizeListItem), total, page, page_size: pageSize }
  }
  const { view = 'all', search = '', page = 1, pageSize = 10, date = '', category = '', status = '' } = filters
  const filtered = cases.filter((item) => {
    const detail = getMutableCaseDetail(item.id)
    const submitted = Boolean(detail.conclusion?.submitted)
    const decided = Boolean(detail.decision)
    const partyCategory = item.id.endsWith('1') ? 'Dosen' : 'Mahasiswa'
    const matchesView = view === 'pending'
      ? submitted && !decided
      : view === 'decided'
        ? decided
        : view === 'in-progress'
          ? !submitted
          : true
    return matchesView &&
      item.caseNumber.includes(search) &&
      (!filters.violationType || item.violationType === filters.violationType) &&
      (!date || detail.createdAt === date) &&
      (!category || partyCategory === category) &&
      (!status || item.status === status)
  })
  const start = (Number(page) - 1) * Number(pageSize)
  const items = filtered.slice(start, start + Number(pageSize)).map((item) => {
    const detail = getMutableCaseDetail(item.id)
    return {
      ...item,
      recommendationSubmitted: Boolean(detail.conclusion?.submitted),
      conclusionResult: detail.conclusion?.result || '',
      severity: detail.conclusion?.severity || '',
      partyCategory: item.id.endsWith('1') ? 'Dosen' : 'Mahasiswa',
      createdAt: detail.createdAt,
    }
  })
  return mockResponse({ items, total: filtered.length })
}

export async function createCase(payload) {
  if (!useMock) {
    const reporter = payload.reporter || {}
    const incidents = payload.incidents || []
    // ReporterInput di backend tidak mengenal contact/relation_to_other dan
    // menolak field tak dikenal, jadi petakan eksplisit (bukan reportInputPerson).
    const reporterInput = {
      name: reporter.name || '',
      age: reporter.age ? Number(reporter.age) : null,
      gender: genderCodes[reporter.gender] || reporter.gender || '',
      category: categoryCodes[reporter.status] || reporter.category || '',
      id_number: reporter.identity || '',
      institution: reporter.institution || reporter.campus || '',
      faculty: reporter.faculty || '',
      program: reporter.program || '',
      phone: reporter.contact || '',
      email: reporter.email || '',
    }
    const manualPayload = {
      reporter: reporterInput,
      reporter_is_victim: false,
      victim: reportInputPerson(payload.victim),
      accused: [reportInputPerson(payload.perpetrator)],
      incidents: incidents.map((incident) => ({
        date_start: incident.dateStart,
        date_end: incident.dateEnd || '',
        location: incident.location,
        description: incident.description,
      })),
      violation_types: (payload.violationTypes || []).map((value) => value?.id || value),
      evidence_links: (payload.evidenceLinks || [])
        .filter((link) => link.url)
        .map((link) => ({ url: link.url, note: link.note || '' })),
      witnesses: (payload.witnesses || [])
        .filter((witness) => witness.name)
        .map((witness) => ({
          name: witness.name,
          contact: witness.contact || '',
          involvement: witness.involvement || '',
          note: witness.note || '',
        })),
      additional_description: payload.officerNote || '',
      reported_elsewhere: false,
      reported_to: '',
      expectation: '',
      consent: false,
      consent_text_version: '',
      channel: channelCodes[payload.channel] || payload.channel,
      referral_unit: payload.sourceUnit || '',
      reporter_confidential: Boolean(reporter.identityHidden),
      received_at: payload.receivedAt || '',
      officer_note: [payload.officerNote, payload.receivedBy ? `Petugas penerima: ${payload.receivedBy}` : ''].filter(Boolean).join('\n'),
    }
    const formData = new FormData()
    formData.append('payload', JSON.stringify(manualPayload))
    for (const file of payload.evidences || []) {
      if (typeof File !== 'undefined' && file instanceof File) formData.append('evidences', file)
    }
    const result = await apiRequest('/api/cases', { method: 'POST', body: formData })
    return { caseNumber: result.case_number, pin: result.pin }
  }
  const caseNumber = String(nextCaseNumber++)
  cases = [{ id: caseNumber, caseNumber, violationType: payload.violationTypes?.[0] || 'Belum diverifikasi', channel: payload.channel || 'Tatap muka', status: 'DILAPORKAN', assignedTo: payload.assignToMe ? 'Satgas A' : null, daysLeft: null }, ...cases]
  const detail = createCaseDetail(cases[0])
  if (payload.reporter) {
    detail.reporter = { ...detail.reporter, ...payload.reporter, whatsapp: payload.reporter.contact || '' }
    if (payload.reporter.identityHidden) {
      detail.reporter = { ...detail.reporter, name: 'Dirahasiakan', identity: '', whatsapp: '', email: '' }
    }
  }
  if (payload.victim) detail.victim = { ...detail.victim, ...payload.victim }
  if (payload.perpetrator) detail.reportedPerson = { ...detail.reportedPerson, ...payload.perpetrator }
  if (payload.incidents?.length) {
    detail.incidents = payload.incidents
    detail.chronology = payload.incidents.map((incident) => incident.description).filter(Boolean).join('\n')
  }
  if (payload.violationTypes?.length) detail.violationTypes = payload.violationTypes
  if (payload.officerNote) detail.additionalDescription = payload.officerNote
  if (payload.evidences?.length) {
    detail.evidences = payload.evidences.map((file, index) => ({
      ...file,
      id: `evidence-${caseNumber}-${index}`,
      uploadedBy: 'Satgas A',
      uploadedAt: new Date().toLocaleDateString('id-ID'),
    }))
  }
  caseDetails.set(caseNumber, detail)
  return mockResponse({ caseNumber, pin: '483920' }, 450)
}

export async function getCase(id) {
  if (!useMock) return normalizeDetail(await apiRequest(`/api/cases/${id}`))
  if (!cases.some((record) => record.id === id)) {
    const error = new Error('Kasus tidak ditemukan.')
    error.status = 404
    throw error
  }
  return mockResponse(getMutableCaseDetail(id))
}

export async function saveVerification(id, payload) {
  if (!useMock) return apiRequest(`/api/cases/${id}/verification`, { method: 'POST', body: JSON.stringify({
    result: payload.result,
    note_for_reporter: payload.note || '',
  }) })
  return updateMockCase(id, (detail) => {
    detail.verification = { ...detail.verification, ...payload }
    detail.status = payload.result === 'PERLU_DILENGKAPI' ? 'PERLU_DILENGKAPI' : 'PENELAAHAN'
    detail.daysLeft = detail.status === 'PENELAAHAN' ? 7 : null
    detail.deadline = mockDeadline(detail.status, detail.daysLeft)
    if (payload.violationType) detail.violationTypes = [payload.violationType]
    detail.violationType = payload.violationType || detail.violationType
    cases = cases.map((item) => item.id === id ? { ...item, status: detail.status, daysLeft: detail.daysLeft, deadline: detail.deadline, violationType: payload.violationType || item.violationType } : item)
    addActivity(detail, `Verifikasi disimpan: ${payload.result}`)
  })
}

export async function saveReview(id, payload) {
  if (!useMock) return apiRequest(`/api/cases/${id}/review`, { method: 'POST', body: JSON.stringify({
    victim_identified: '',
    witness_identified: '',
    initial_evidence_note: payload.summary || '',
  }) })
  return updateMockCase(id, (detail) => {
    detail.review = { ...detail.review, ...payload }
    addActivity(detail, 'Penelaahan diperbarui')
  })
}

export async function continueReview(id) {
  if (!useMock) return apiRequest(`/api/cases/${id}/review/continue`, { method: 'POST' })
  return updateMockCase(id, (detail) => {
    if (detail.status !== 'PENELAAHAN') {
      const error = new Error('Kasus hanya dapat dilanjutkan saat status PENELAAHAN.')
      error.status = 409
      throw error
    }
    if (!detail.review?.summary) {
      const error = new Error('Catat hasil penelaahan sebelum melanjutkan ke pemeriksaan.')
      error.status = 409
      throw error
    }
    detail.status = 'PEMERIKSAAN'
    detail.review.examDueDays = 30
    detail.daysLeft = 30
    detail.deadline = mockDeadline('PEMERIKSAAN', 30)
    cases = cases.map((item) => item.id === id ? { ...item, status: 'PEMERIKSAAN', daysLeft: 30, deadline: detail.deadline } : item)
    addActivity(detail, 'Kasus dilanjutkan ke pemeriksaan')
  })
}

export async function addExaminationSession(id, payload) {
  if (!useMock) return apiRequest(`/api/cases/${id}/sessions`, { method: 'POST', body: JSON.stringify({
    session_date: payload.date,
    summary: payload.summary,
    participants: [{ party_id: Number(payload.partyId), role: 'DIPERIKSA' }],
  }) })
  return updateMockCase(id, (detail) => {
    detail.review.sessions.push({
      ...payload,
      id: `session-${Date.now()}`,
      party: payload.party,
      reviewer: 'Satgas A',
    })
    addActivity(detail, `Sesi pemeriksaan ditambahkan: ${payload.party}`)
  })
}

export async function addCaseEvidence(id, formData, category = 'BUKTI') {
  if (!useMock) {
    formData.append('category', category)
    return apiRequest(`/api/cases/${id}/evidences`, { method: 'POST', body: formData })
  }
  const files = formData.getAll('evidences')
  return updateMockCase(id, (detail) => {
    for (const file of files) {
      detail.evidences.push({
        id: `evidence-${Date.now()}-${detail.evidences.length}`,
        originalName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        uploadedBy: 'Satgas A',
        uploadedAt: new Date().toLocaleDateString('id-ID'),
        category,
      })
    }
    addActivity(detail, category === 'BAI' ? 'Berita acara pemeriksaan diunggah' : 'Bukti tambahan diunggah')
  })
}

export async function saveCaseCondition(id, payload) {
  if (!useMock) return apiRequest(`/api/cases/${id}/condition`, { method: 'PUT', body: JSON.stringify({ condition: payload.caseCondition }) })
  return updateMockCase(id, (detail) => {
    detail.caseCondition = payload.caseCondition
    addActivity(detail, 'Kondisi kasus diperbarui')
  })
}

export async function addReferral(id, payload) {
  if (!useMock) return apiRequest(`/api/cases/${id}/referrals`, { method: 'POST', body: JSON.stringify({
    service_type: referralCodes[payload.service] || payload.service,
    institution: payload.organization,
    referral_date: payload.date,
    follow_up_status: 'DIAJUKAN',
    notes: payload.note || '',
  }) })
  return updateMockCase(id, (detail) => {
    detail.referrals.push({ ...payload, id: `referral-${Date.now()}`, status: 'Diajukan', createdAt: new Date().toLocaleDateString('id-ID') })
    addActivity(detail, `Rujukan layanan ditambahkan: ${payload.service}`)
  })
}

export async function saveRecovery(id, payload) {
  if (!useMock) return apiRequest(`/api/cases/${id}/recovery`, { method: 'POST', body: JSON.stringify({
    type: recoveryCodes[payload.status] || payload.status,
    note: payload.note || '',
    recorded_at: payload.date,
  }) })
  return updateMockCase(id, (detail) => {
    const assignee = typeof detail.assignedTo === 'object' ? detail.assignedTo?.name : detail.assignedTo
    detail.recoveries = [...(detail.recoveries || []), {
      id: `recovery-${Date.now()}`,
      type: recoveryCodes[payload.status] || payload.status,
      note: payload.note || '',
      recorded_at: payload.date,
      created_by: { name: assignee || 'Satgas A' },
    }]
    detail.recovery = { ...detail.recovery, ...payload }
    addActivity(detail, 'Pemantauan pemulihan diperbarui')
  })
}

export async function saveConclusion(id, payload) {
  if (!useMock) {
    const isProven = payload.result === 'TERBUKTI'
    return apiRequest(`/api/cases/${id}/conclusion`, { method: 'POST', body: JSON.stringify({
      result: payload.result,
      summary: payload.basis || '',
      recommendations: isProven ? [{
        category: recommendationCodes[payload.category] || payload.category,
        severity: severityCodes[payload.severity] || payload.severity,
        description: '',
      }] : [],
    }) })
  }
  return updateMockCase(id, (detail) => {
    detail.conclusion = { ...detail.conclusion, ...payload, submitted: false }
    addActivity(detail, 'Draf kesimpulan disimpan')
  })
}

export async function submitConclusion(id) {
  if (!useMock) return apiRequest(`/api/cases/${id}/conclusion/submit`, { method: 'POST' })
  return updateMockCase(id, (detail) => {
    detail.conclusion.submitted = true
    detail.status = 'REKOMENDASI'
    cases = cases.map((item) => item.id === id ? { ...item, status: 'REKOMENDASI' } : item)
    addActivity(detail, 'Rekomendasi diajukan ke pejabat')
  })
}

export async function saveDelivery(id, payload) {
  if (!useMock) return apiRequest(`/api/cases/${id}/delivery`, { method: 'POST', body: JSON.stringify({
    delivered_to: payload.recipient,
    delivered_at: payload.date,
    name_restored: false,
    note: payload.method || '',
  }) })
  return updateMockCase(id, (detail) => {
    detail.delivery = { ...payload, recordedAt: new Date().toISOString() }
    addActivity(detail, 'Penyampaian hasil keputusan dicatat')
  })
}

export async function closeCase(id) {
  if (!useMock) return apiRequest(`/api/cases/${id}/close`, { method: 'POST' })
  return updateMockCase(id, (detail) => {
    detail.status = 'SELESAI'
    cases = cases.map((item) => item.id === id ? { ...item, status: 'SELESAI' } : item)
    addActivity(detail, 'Kasus ditutup')
  })
}

export async function getDecisionView(id) {
  if (!useMock) {
    const result = await apiRequest(`/api/cases/${id}/decision-view`)
    const recommendation = result.conclusion.recommendations?.[0]
    return {
      id: String(result.id),
      caseNumber: result.case_number,
      violationType: (result.violation_types || []).map((code) => violenceLabels[code] || code).join(', ') || 'Belum ditentukan',
      channel: channelLabels[result.channel] || result.channel,
      reportedAt: displayDate(result.created_at),
      assignedTo: memberName(result.assigned_to) || 'Belum ada',
      status: result.status,
      conclusion: {
        result: result.conclusion.result,
        category: recommendationLabels[recommendation?.category] || '',
        severity: severityLabels[recommendation?.severity] || '',
        basis: result.conclusion.summary,
        submittedAt: displayDate(result.submitted_at),
      },
      attachments: (result.evidences || []).map((evidence) => ({
        id: String(evidence.id),
        originalName: evidence.original_name,
        mimeType: evidence.mime_type,
        sizeBytes: evidence.size_bytes,
        uploadedBy: '—',
        uploadedAt: displayDate(evidence.uploaded_at),
        category: evidence.category,
      })),
      decision: null,
    }
  }
  const detail = getMutableCaseDetail(id)
  if (!detail.conclusion?.submitted) {
    const error = new Error('Rekomendasi kasus belum diajukan kepada pejabat.')
    error.status = 403
    throw error
  }
  const evidenceAttachments = detail.evidences
    .filter((evidence) => ['BAI', 'LAMPIRAN'].includes(evidence.category))
    .map(({ id: evidenceId, originalName, mimeType, sizeBytes, uploadedBy, uploadedAt, category }) => ({
      id: evidenceId, originalName, mimeType, sizeBytes, uploadedBy, uploadedAt, category,
    }))
  return mockResponse({
    id: detail.id,
    caseNumber: detail.caseNumber,
    violationType: detail.violationType,
    channel: detail.channel,
    reportedAt: detail.createdAt,
    assignedTo: detail.assignedTo,
    status: detail.status,
    conclusion: {
      result: detail.conclusion.result,
      category: detail.conclusion.category,
      severity: detail.conclusion.severity,
      basis: detail.conclusion.basis,
      submittedAt: '2026-10-10',
    },
    attachments: evidenceAttachments,
    decision: detail.decision,
  })
}

export async function recordDecision(id, payload) {
  if (!useMock) {
    const result = await apiRequest(`/api/cases/${id}/decision`, { method: 'POST', body: JSON.stringify({
      decision_type: decisionCodes[payload.outcome] || payload.outcome,
      sanction_detail: payload.sanctionDetail || '',
      decided_at: payload.date,
    }) })
    return normalizeDecision({ ...result, status: result.status })
  }
  return updateMockCase(id, (detail) => {
    if (!detail.conclusion?.submitted) {
      const error = new Error('Rekomendasi kasus belum diajukan kepada pejabat.')
      error.status = 403
      throw error
    }
    detail.decision = {
      outcome: payload.outcome,
      date: payload.date,
      officer: 'Pejabat',
      sanctionDetail: payload.sanctionDetail || '',
      followUp: payload.outcome === 'Tidak terbukti' ? 'Kasus ditutup' : 'Pemantauan sanksi',
    }
    detail.status = payload.outcome === 'Tidak terbukti' ? 'SELESAI' : 'PEMANTAUAN'
    cases = cases.map((item) => item.id === id ? { ...item, status: detail.status } : item)
    addActivity(detail, 'Keputusan pejabat dicatat', 'Pejabat')
  })
}

export async function getDecisionHistory(filters = {}) {
  if (!useMock) {
    const statuses = ['KEPUTUSAN', 'PEMANTAUAN', 'SELESAI']
    const pages = await Promise.all(statuses.map(async (status) => {
      const items = []
      let page = 1
      let total = 0
      do {
        const query = caseQuery({ search: filters.search, status, page, pageSize: 50 }).toString()
        const result = await apiRequest(`/api/cases?${query}`)
        items.push(...result.items)
        total = Number(result.total)
        page += 1
      } while (items.length < total)
      return items
    }))
    let items = pages.flat()
      .filter((item) => item.decision)
      .map((item) => {
        const decision = normalizeDecision({ ...item.decision, status: item.status })
        return {
          caseNumber: item.case_number,
          date: decision.date,
          outcome: decision.outcome,
          partyCategory: '—',
          severity: '—',
          officer: '—',
          followUp: decision.followUp || 'Menunggu penyampaian hasil',
        }
      })
      .filter((item) => !filters.date || item.date === filters.date)
      .filter((item) => !filters.status || item.outcome === filters.status)
      .sort((left, right) => right.date.localeCompare(left.date))
    const total = items.length
    const page = Number(filters.page || 1)
    const pageSize = Number(filters.pageSize || 10)
    const start = (page - 1) * pageSize
    return {
      items: items.slice(start, start + pageSize),
      total,
      summary: {
        sanctions: items.filter((item) => item.outcome !== 'Tidak terbukti').length,
        notProven: items.filter((item) => item.outcome === 'Tidak terbukti').length,
      },
    }
  }
  const items = cases
    .filter((item) => ['KEPUTUSAN', 'PEMANTAUAN', 'SELESAI'].includes(item.status))
    .map((item, index) => {
      const detail = getMutableCaseDetail(item.id)
      const decision = detail.decision || {
        outcome: index % 2 ? 'Tidak terbukti' : 'Sanksi sesuai rekomendasi',
        date: `2026-10-${String(15 - index).padStart(2, '0')}`,
        officer: 'Pejabat',
        followUp: index % 2 ? 'Kasus ditutup' : 'Pemantauan sanksi',
      }
      return {
        caseNumber: item.caseNumber,
        date: decision.date,
        outcome: decision.outcome,
        partyCategory: index % 2 ? 'Mahasiswa' : 'Dosen',
        severity: detail.conclusion?.severity || '—',
        officer: decision.officer,
        followUp: decision.followUp,
      }
    })
    .filter((item) => !filters.search || item.caseNumber.includes(filters.search))
    .filter((item) => !filters.date || item.date === filters.date)
    .filter((item) => !filters.category || item.partyCategory === filters.category)
    .filter((item) => !filters.status || item.outcome === filters.status)
    .sort((a, b) => b.date.localeCompare(a.date))
  const page = Number(filters.page || 1)
  const pageSize = Number(filters.pageSize || 10)
  return mockResponse({
    items: items.slice((page - 1) * pageSize, page * pageSize),
    total: items.length,
    summary: {
      sanctions: items.filter((item) => item.outcome !== 'Tidak terbukti').length,
      notProven: items.filter((item) => item.outcome === 'Tidak terbukti').length,
    },
  })
}

export async function downloadEvidence(caseId, evidenceId) {
  if (useMock) {
    const detail = getMutableCaseDetail(caseId)
    const evidence = detail.evidences.find((item) => item.id === evidenceId)
    if (!evidence) throw new Error('Berkas bukti tidak ditemukan.')
    throw new Error('Berkas bukti tidak tersedia.')
  }
  const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || ''}/api/evidences/${evidenceId}/download`, { credentials: 'include' })
  if (!response.ok) {
    const error = new Error('Berkas bukti gagal diunduh.')
    error.status = response.status
    throw error
  }
  return response.blob()
}

export { mockCases }
