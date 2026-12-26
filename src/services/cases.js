import { apiRequest, apiRequestBlob } from './apiClient'
import { mockResponse } from './mock'
import { REVIEW_RESULT_LABELS, recommendationLabels, severityLabels } from '../constants/options'
import { FALLBACK_ETHICS, FALLBACK_FACTORS, FALLBACK_FOLLOWUPS, FALLBACK_SANCTIONS, FALLBACK_VIOLATIONS } from './master'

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
const decisionLabels = { SANKSI: 'Terbukti dengan sanksi', TIDAK_TERBUKTI: 'Tidak terbukti' }
const decisionCodes = Object.fromEntries(Object.entries(decisionLabels).map(([code, label]) => [label, code]))
const recommendationCodes = Object.fromEntries(Object.entries(recommendationLabels).map(([code, label]) => [label, code]))
const severityCodes = Object.fromEntries(Object.entries(severityLabels).map(([code, label]) => [label, code]))
const referralLabels = { PSIKOLOGIS: 'Psikologis', HUKUM: 'Hukum', MEDIS: 'Medis', PERLINDUNGAN: 'Perlindungan' }
const referralCodes = Object.fromEntries(Object.entries(referralLabels).map(([code, label]) => [label, code]))
const recoveryLabels = { PEMANTAUAN: 'Pemantauan', EVALUASI: 'Evaluasi', PENCEGAHAN: 'Pencegahan' }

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

function mockToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

// mockNeedsAction meniru definisi needs_action backend untuk mode mock.
function mockNeedsAction(item) {
  if (item.status === 'DILAPORKAN' && !item.assignedTo) return true
  if (item.status === 'PERLU_DILENGKAPI') return true
  const deadline = mockDeadline(item.status, item.daysLeft)
  return item.assignedTo === 'Satgas A' && Boolean(deadline) && ['MENDEKATI', 'MELEWATI'].includes(deadline.state)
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
    sanctionDetail: decision.sanction_detail || decision.sanctionDetail || '',
    followUp: decision.status === 'SELESAI' ? 'Kasus ditutup' : decision.status === 'PEMANTAUAN' ? 'Pemantauan sanksi (legasi)' : '',
  }
}

function normalizeRecommendation(item = {}) {
  return {
    ...item,
    id: item.id != null ? String(item.id) : item.id,
    followupId: item.followup_id || item.followupId || '',
    label: item.label || '',
    categoryCode: item.category || '',
    severityCode: item.severity || '',
    categoryLabel: recommendationLabels[item.category] || item.category || '',
    severityLabel: severityLabels[item.severity] || item.severity || '',
    description: item.description || '',
  }
}

function normalizeFactor(factor = {}) {
  return {
    ...factor,
    id: factor.id || factor.factor_id || factor.factorId || '',
    factorId: factor.factor_id || factor.factorId || factor.id || '',
    kind: factor.kind || '',
    label: factor.label || '',
    evidenceRequired: Boolean(factor.evidence_required ?? factor.evidenceRequired),
    evidenceNote: factor.evidence_note || factor.evidenceNote || '',
    clause: factor.clause || null,
  }
}

function normalizeFollowup(followup = {}) {
  return {
    ...followup,
    id: followup.id || followup.followup_id || followup.followupId || '',
    outcome: followup.outcome || '',
    label: followup.label || '',
    clause: followup.clause || null,
  }
}

function normalizeViolationBasis(item = {}) {
  return {
    ...item,
    id: item.id || item.violation_id || item.violationId || item.ethics_violation_id || item.ethicsViolationId || '',
    label: item.label || item.violation_label || item.violationLabel || item.ethics_violation_label || item.ethicsViolationLabel || '',
    clause: item.clause || null,
    regulationTitle: item.regulation_title || item.regulationTitle || item.regulation_id || item.regulationId || '',
    regulationNumber: item.regulation_number || item.regulationNumber || '',
    versionId: item.version_id || item.versionId || '',
    reviewStatus: item.review_status || item.reviewStatus || '',
  }
}

function normalizeAnalysis(item = {}) {
  const factors = (item.factors || []).map(normalizeFactor)
  const followups = (item.followups || []).map(normalizeFollowup)
  const followupIds = item.followup_ids || item.followupIds || followups.map((followup) => followup.id)
  const violations = (item.violations || []).map(normalizeViolationBasis)
  const ethicsViolations = (item.ethics_violations || item.ethicsViolations || []).map(normalizeViolationBasis)
  const rawViolationIds = item.violation_ids ?? item.violationIds
  const violationIds = Array.from(new Set((Array.isArray(rawViolationIds) && rawViolationIds.length
    ? rawViolationIds
    : (violations.length
      ? violations.map((violation) => violation.id)
      : (item.violation_id || item.violationId ? [item.violation_id || item.violationId] : []))).filter(Boolean)))
  const rawEthicsViolationIds = item.ethics_violation_ids ?? item.ethicsViolationIds
  const ethicsViolationIds = Array.from(new Set((Array.isArray(rawEthicsViolationIds) && rawEthicsViolationIds.length
    ? rawEthicsViolationIds
    : (ethicsViolations.length
      ? ethicsViolations.map((violation) => violation.id)
      : (item.ethics_violation_id || item.ethicsViolationId ? [item.ethics_violation_id || item.ethicsViolationId] : []))).filter(Boolean)))
  const sanctions = (item.sanctions?.length ? item.sanctions : (item.sanction ? [item.sanction] : [])).map((sanction) => ({ ...sanction }))
  const rawSanctionIds = item.sanction_ids || item.sanctionIds || (item.sanction_id ? [item.sanction_id] : item.sanctionId ? [item.sanctionId] : sanctions.map((sanction) => sanction.id))
  const sanctionIds = Array.from(new Set(rawSanctionIds.filter(Boolean)))
  const primarySanction = sanctions[0] || item.sanction || null
  const customFactors = (item.custom_factors || item.customFactors || []).map((factor) => ({
    ...factor,
    id: factor.id != null ? String(factor.id) : '',
    kind: factor.kind || '',
    label: factor.label || '',
    evidenceNote: factor.evidence_note || factor.evidenceNote || '',
    custom: true,
  }))
  const customSanctions = (item.custom_sanctions || item.customSanctions || []).map((sanction) => ({
    ...sanction,
    id: sanction.id != null ? String(sanction.id) : '',
    label: sanction.label || '',
    severity: sanction.severity || sanction.level || '',
    custom: true,
  }))
  return {
    ...item,
    id: item.id != null ? String(item.id) : '',
    partyId: item.party_id != null ? String(item.party_id) : (item.partyId != null ? String(item.partyId) : ''),
    partyName: item.party_name || item.party?.name || item.partyName || '',
    partyCategory: item.party_category || item.party?.category || item.partyCategory || '',
    outcome: item.outcome || '',
    track: item.track || '',
    violationId: violationIds[0] || '',
    violationLabel: item.violation_label || item.violationLabel || violations[0]?.label || '',
    violationIds,
    violations,
    ethicsViolationId: ethicsViolationIds[0] || '',
    ethicsViolationLabel: item.ethics_violation_label || item.ethicsViolationLabel || ethicsViolations[0]?.label || '',
    ethicsViolationIds,
    ethicsViolations,
    sanctionId: sanctionIds[0] || item.sanction_id || item.sanctionId || '',
    sanction: primarySanction,
    sanctionIds,
    sanctions: sanctions.length > 0 ? sanctions : (primarySanction ? [primarySanction] : []),
    deliberationNote: item.deliberation_note || item.deliberationNote || '',
    masterVersionId: item.master_version_id || item.masterVersionId || '',
    reviewStatus: item.review_status || item.reviewStatus || item.legal_basis?.review_status || '',
    legalBasis: item.legal_basis || item.legalBasis || null,
    factors,
    customFactors,
    customSanctions,
    followups,
    followupIds,
    createdBy: item.created_by || item.createdBy || null,
    createdAt: displayDate(item.created_at || item.createdAt),
    updatedAt: displayDate(item.updated_at || item.updatedAt),
  }
}

function normalizeReview(reviewNote = {}) {
  return {
    result: reviewNote.result || '',
    resultLabel: reviewNote.result_label || reviewNote.resultLabel || REVIEW_RESULT_LABELS[reviewNote.result] || '',
    summary: [reviewNote.victim_identified, reviewNote.witness_identified, reviewNote.initial_evidence_note].filter(Boolean).join('\n'),
    victimIdentified: reviewNote.victim_identified || '',
    witnessIdentified: reviewNote.witness_identified || '',
    initialEvidenceNote: reviewNote.initial_evidence_note || '',
    hasNote: Boolean(reviewNote.victim_identified || reviewNote.witness_identified || reviewNote.initial_evidence_note),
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
    caseCondition: item.case_condition || null,
    possibleDuplicateOf: item.possible_duplicate_of || null,
    deadline: item.deadline || null,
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
    date_from: filters.dateFrom,
    date_to: filters.dateTo,
    page: filters.page || 1,
    page_size: filters.pageSize || 10,
    assigned: filters.assigned,
    needs_action: filters.needsAction ? 'true' : '',
  }
  // Kompatibilitas pemanggil lama: filters.date berarti satu hari penuh.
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
  const latestDelivery = detail.deliveries?.[detail.deliveries.length - 1]
  const conclusionRecommendations = (detail.recommendations || []).map(normalizeRecommendation)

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
    possibleDuplicateOf: detail.possible_duplicate_of || null,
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
      ...normalizeReview(reviewNote),
      sessions: (detail.sessions || []).map((session) => ({
        id: String(session.id),
        date: session.session_date,
        sessionDate: session.session_date,
        party: session.participants?.map((participant) => participant.party_name).filter(Boolean).join(', ') || '—',
        reviewer: session.examiner?.name || '—',
        summary: session.summary,
        participants: session.participants || [],
      })),
      examDueDays: detail.deadline?.days_left ?? null,
    },
    sessions: detail.sessions || [],
    analyses: (detail.analyses || []).map(normalizeAnalysis),
    referrals: (detail.referrals || []).map((referral) => ({
      id: String(referral.id),
      service: referralLabels[referral.service_type] || referral.service_type,
      organization: referral.institution,
      status: referral.follow_up_status === 'DIAJUKAN' ? 'Diajukan' : referral.follow_up_status === 'DIPROSES' ? 'Diproses' : referral.follow_up_status === 'SELESAI' ? 'Selesai' : referral.follow_up_status,
      createdAt: referral.referral_date,
      note: referral.notes,
    })),
    recoveries: (detail.recoveries || []).map((item) => ({
      ...item,
      recorded_at: displayDate(item.recorded_at),
      typeLabel: recoveryLabels[item.type] || item.type,
      recorder: memberName(item.created_by) || '—',
    })),
    conclusion: {
      result: detail.conclusion?.result || '',
      category: conclusionRecommendations[0]?.categoryLabel || '',
      severity: conclusionRecommendations[0]?.severityLabel || '',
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
  { id: '20481735', caseNumber: '20481735', violationType: 'Seksual', channel: 'Portal', status: 'DILAPORKAN', assignedTo: null, daysLeft: 5, createdAt: '2026-12-19', caseCondition: null },
  { id: '20481701', caseNumber: '20481701', violationType: 'Psikis', channel: 'Hotline', status: 'PENELAAHAN', assignedTo: 'Satgas C', daysLeft: 3, createdAt: '2026-12-18', caseCondition: null },
  { id: '20481622', caseNumber: '20481622', violationType: 'Perundungan', channel: 'Rujukan unit', status: 'PEMERIKSAAN', assignedTo: 'Satgas B', daysLeft: -3, createdAt: '2026-12-16', caseCondition: 'DARURAT' },
  { id: '20481590', caseNumber: '20481590', violationType: 'Perundungan', channel: 'Rujukan unit', status: 'PEMERIKSAAN', assignedTo: 'Satgas B', daysLeft: 9, createdAt: '2026-12-15', caseCondition: null },
  { id: '20481411', caseNumber: '20481411', violationType: 'Fisik', channel: 'Portal', status: 'SELESAI', assignedTo: 'Satgas A', daysLeft: null, createdAt: '2026-12-12', caseCondition: null },
  { id: '20481333', caseNumber: '20481333', violationType: 'Psikis', channel: 'Tatap muka', status: 'PERLU_DILENGKAPI', assignedTo: 'Satgas A', daysLeft: 4, createdAt: '2026-12-10', caseCondition: null },
  { id: '20481290', caseNumber: '20481290', violationType: 'Diskriminasi dan intoleransi', channel: 'Portal', status: 'REKOMENDASI', assignedTo: 'Satgas C', daysLeft: 2, createdAt: '2026-12-08', caseCondition: null },
  { id: '20481277', caseNumber: '20481277', violationType: 'Seksual', channel: 'Hotline', status: 'PEMERIKSAAN', assignedTo: 'Satgas A', daysLeft: 18, createdAt: '2026-12-05', caseCondition: null },
  { id: '20481144', caseNumber: '20481144', violationType: 'Fisik', channel: 'Rujukan unit', status: 'PENELAAHAN', assignedTo: 'Satgas B', daysLeft: 6, createdAt: '2026-12-03', caseCondition: null },
  { id: '20481098', caseNumber: '20481098', violationType: 'Psikis', channel: 'Portal', status: 'KEPUTUSAN', assignedTo: 'Satgas C', daysLeft: null, createdAt: '2026-11-28', caseCondition: null },
  { id: '20481031', caseNumber: '20481031', violationType: 'Perundungan', channel: 'Tatap muka', status: 'PEMANTAUAN', assignedTo: 'Satgas A', daysLeft: null, createdAt: '2026-11-25', caseCondition: null },
  { id: '20480987', caseNumber: '20480987', violationType: 'Seksual', channel: 'Portal', status: 'SELESAI', assignedTo: 'Satgas A', daysLeft: null, createdAt: '2026-11-20', caseCondition: null },
  { id: '20480812', caseNumber: '20480812', violationType: 'Perundungan', channel: 'Hotline', status: 'SELESAI', assignedTo: 'Satgas B', daysLeft: null, createdAt: '2026-11-15', caseCondition: null },
  { id: '20480655', caseNumber: '20480655', violationType: 'Fisik', channel: 'Rujukan unit', status: 'SELESAI', assignedTo: 'Satgas C', daysLeft: null, createdAt: '2026-11-10', caseCondition: null },
  { id: '20480547', caseNumber: '20480547', violationType: 'Psikis', channel: 'Portal', status: 'PENELAAHAN', assignedTo: null, daysLeft: 2, createdAt: '2026-11-05', caseCondition: null },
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
    createdAt: record.createdAt || '2026-10-02',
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
    review: { result: '', resultLabel: '', summary: '', victimIdentified: '', witnessIdentified: '', initialEvidenceNote: '', hasNote: false, sessions: [], examDueDays: record.daysLeft },
    parties: [
      { id: 1, partyType: 'TERLAPOR', party_type: 'TERLAPOR', name: 'Budi Terlapor', gender: 'Laki-laki', category: 'MAHASISWA', status: 'Mahasiswa', institution: 'Telkom University', faculty: 'Informatika', contact: '0812xxxxxx03', relation: 'Teman satu kelas' },
      { id: 2, partyType: 'KORBAN', party_type: 'KORBAN', name: 'Dina Korban', gender: 'Perempuan', category: 'MAHASISWA', status: 'Mahasiswa', institution: 'Telkom University', faculty: 'Informatika', contact: '0813xxxxxx02', relation: 'Teman satu kelas' },
    ],
    witnesses: [
      { id: 1, name: 'Saksi Laporan', contact: '0812xxxxxx09', involvement: 'Melihat kejadian', note: '' },
    ],
    analyses: [],
    caseCondition: 'TIDAK_DARURAT',
    referrals: [],
    recoveries: [],
    conclusion: hasRecommendation
      ? { result: record.status === 'KEPUTUSAN' && record.id === '20481098' ? 'TIDAK_TERBUKTI' : 'TERBUKTI', category: 'Administratif', severity: 'Sedang', basis: 'Berdasarkan hasil penelaahan dan sesi pemeriksaan, Satgas menilai keterangan para pihak dan bukti yang dilampirkan saling bersesuaian.', submitted: true, recommendations: record.id === '20481098' ? [{ id: 'legacy-1', categoryCode: 'ADMINISTRATIF', severityCode: 'SEDANG', categoryLabel: 'Administratif', severityLabel: 'Sedang', description: 'Pemulihan nama baik' }] : [{ id: 'legacy-1', categoryCode: 'ADMINISTRATIF', severityCode: 'SEDANG', categoryLabel: 'Administratif', severityLabel: 'Sedang', description: 'Teguran tertulis' }] }
      : { result: '', category: '', severity: '', basis: '', submitted: false, recommendations: [] },
    decision: hasDecision ? {
      outcome: record.id === '20481098' ? 'Tidak terbukti' : 'Terbukti dengan sanksi',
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

  const {
    search = '', status = '', violationType = '', channel = '', assigned = '',
    dateFrom = '', dateTo = '', needsAction = false, page = 1, pageSize = 10,
  } = filters
  const filtered = cases
    .filter((item) => {
      const created = item.createdAt || ''
      return item.caseNumber.includes(search) &&
        (!status || item.status === status) &&
        (!violationType || item.violationType === violationType) &&
        (!channel || item.channel === channel) &&
        (!dateFrom || created >= dateFrom) &&
        (!dateTo || created <= dateTo) &&
        (!assigned || (assigned === 'none' ? !item.assignedTo : assigned === 'me' ? item.assignedTo === 'Satgas A' : true)) &&
        (!needsAction || mockNeedsAction(item))
    })
    // Urutan sama dengan backend: DARURAT dulu, lalu tanggal masuk terbaru.
    .sort((left, right) => (right.caseCondition === 'DARURAT') - (left.caseCondition === 'DARURAT')
      || (right.createdAt || '').localeCompare(left.createdAt || '')
      || right.caseNumber.localeCompare(left.caseNumber))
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
      referral_unit: (payload.sourceUnit || '').trim(),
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
  cases = [{ id: caseNumber, caseNumber, violationType: payload.violationTypes?.[0] || 'Belum diverifikasi', channel: payload.channel || 'Tatap muka', status: 'DILAPORKAN', assignedTo: payload.assignToMe ? 'Satgas A' : null, daysLeft: null, createdAt: mockToday(), caseCondition: null }, ...cases]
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
    result: payload.result || '',
    victim_identified: payload.victim_identified ?? payload.victimIdentified ?? '',
    witness_identified: payload.witness_identified ?? payload.witnessIdentified ?? '',
    initial_evidence_note: payload.initial_evidence_note ?? payload.summary ?? '',
  }) })
  return updateMockCase(id, (detail) => {
    const summary = payload.initial_evidence_note ?? payload.summary ?? detail.review?.summary ?? ''
    detail.review = {
      ...detail.review,
      ...payload,
      result: payload.result || '',
      resultLabel: REVIEW_RESULT_LABELS[payload.result] || '',
      summary,
      initialEvidenceNote: payload.initial_evidence_note ?? payload.summary ?? '',
      hasNote: Boolean(summary || detail.review?.victimIdentified || detail.review?.witnessIdentified),
    }
    addActivity(detail, 'Penelaahan diperbarui')
  })
}

export async function continueReview(id) {
  if (!useMock) return apiRequest(`/api/cases/${id}/review/continue`, { method: 'POST' })
  return updateMockCase(id, (detail) => {
    if (detail.status !== 'PENELAAHAN') {
      const error = new Error('Kasus hanya dapat dilanjutkan saat kasus berada pada tahap Penelaahan.')
      error.status = 409
      throw error
    }
    if (!detail.review?.hasNote && !detail.review?.summary) {
      const error = new Error('Catat hasil penelaahan sebelum melanjutkan ke pemeriksaan.')
      error.status = 409
      throw error
    }
    if (detail.review?.result === 'DITUTUP') {
      const error = new Error('Hasil penelaahan DITUTUP — gunakan penutupan kasus, atau ubah hasil penelaahan dahulu.')
      error.status = 409
      throw error
    }
    if (detail.review?.result !== 'DILANJUTKAN') {
      const error = new Error('Simpan hasil penelaahan sebagai DILANJUTKAN sebelum melanjutkan ke pemeriksaan.')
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

export async function closeReview(id, payload) {
  if (!useMock) return apiRequest(`/api/cases/${id}/review/close`, { method: 'POST', body: JSON.stringify({ reason: payload?.reason || '' }) })
  return updateMockCase(id, (detail) => {
    if (detail.status !== 'PENELAAHAN') {
      const error = new Error('Kasus hanya dapat ditutup dari tahap PENELAAHAN.')
      error.status = 409
      throw error
    }
    if (!String(payload?.reason || '').trim()) {
      const error = new Error('Alasan tidak melanjutkan kasus wajib diisi.')
      error.status = 422
      throw error
    }
    detail.status = 'SELESAI'
    cases = cases.map((item) => item.id === id ? { ...item, status: 'SELESAI' } : item)
    addActivity(detail, `Kasus ditutup dari penelaahan: ${payload.reason}`)
  })
}

export async function addExaminationSession(id, payload) {
  if (!useMock) {
    const participant = payload.source === 'witness'
      ? { witness_id: Number(payload.witnessId), exam_type: 'SAKSI' }
      : { party_id: Number(payload.partyId), exam_type: payload.examType }
    if (payload.role?.trim()) participant.role = payload.role.trim()
    return apiRequest(`/api/cases/${id}/sessions`, { method: 'POST', body: JSON.stringify({
      session_date: payload.date,
      summary: payload.summary,
      participants: [participant],
    }) })
  }
  return updateMockCase(id, (detail) => {
    const participant = payload.source === 'witness'
      ? { exam_type: 'SAKSI', party_type: 'SAKSI', party_name: payload.party || 'Saksi laporan', role: payload.role || 'SAKSI' }
      : { exam_type: payload.examType, party_type: payload.examType, party_name: payload.party || 'Pihak kasus', role: payload.role || payload.examType }
    detail.review.sessions.push({
      id: `session-${Date.now()}`,
      date: payload.date,
      sessionDate: payload.date,
      summary: payload.summary,
      reviewer: 'Satgas A',
      party: participant.party_name,
      participants: [participant],
    })
    addActivity(detail, `Sesi pemeriksaan ditambahkan: ${participant.party_name}`)
  })
}

export async function addCaseEvidence(id, formData, category = 'LAMPIRAN') {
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

function mockViolationBasis(definition, track) {
  if (!definition) return null
  if (track === 'KODE_ETIK') {
    return {
      id: definition.id,
      label: definition.label,
      clause: { id: definition.id, locator: definition.clause?.locator || '', summary: definition.clause?.summary || definition.label, kind: 'ETHICS' },
      regulation_id: 'TELU_ETIK_MHS',
      regulation_title: definition.regulation_title || 'Pedoman Kode Etik Mahasiswa',
      regulation_number: definition.regulation_number || '',
      version_id: definition.version_id || 'TELU_ETIK_MHS_V1',
      review_status: definition.review_status || 'PENDING_LEGAL_APPROVAL',
    }
  }
  return {
    id: definition.id,
    label: definition.label,
    clause: { id: definition.id, locator: definition.clause?.locator || '', summary: definition.description || '', kind: 'VIOLATION' },
    regulation_id: 'PM55',
    regulation_title: 'Permendikbudristek tentang Pencegahan dan Penanganan Kekerasan di Lingkungan Perguruan Tinggi',
    regulation_number: '55/2024',
    version_id: 'PM55_V1',
    review_status: 'PENDING_LEGAL_APPROVAL',
  }
}

function mockAnalysisView(payload, existing) {
  const partyId = Number(payload.party_id ?? payload.partyId)
  const rawViolationIds = payload.violation_ids ?? payload.violationIds ?? (payload.violation_id ? [payload.violation_id] : payload.violationId ? [payload.violationId] : [])
  const violationIds = Array.from(new Set(rawViolationIds.filter(Boolean)))
  const rawEthicsViolationIds = payload.ethics_violation_ids ?? payload.ethicsViolationIds ?? (payload.ethics_violation_id ? [payload.ethics_violation_id] : payload.ethicsViolationId ? [payload.ethicsViolationId] : [])
  const ethicsViolationIds = Array.from(new Set(rawEthicsViolationIds.filter(Boolean)))
  const violations = violationIds.map((id) => mockViolationBasis(FALLBACK_VIOLATIONS.find((item) => item.id === id), 'PPKPT')).filter(Boolean)
  const ethicsViolations = ethicsViolationIds.map((id) => mockViolationBasis(FALLBACK_ETHICS.find((item) => item.id === id), 'KODE_ETIK')).filter(Boolean)
  const rawSanctionIds = payload.sanction_ids ?? payload.sanctionIds ?? (payload.sanction_id ? [payload.sanction_id] : payload.sanctionId ? [payload.sanctionId] : [])
  const sanctionIds = Array.from(new Set(rawSanctionIds.filter(Boolean)))
  const sanctions = sanctionIds.map((id) => {
    const definition = FALLBACK_SANCTIONS.find((item) => item.id === id)
    if (!definition) return null
    return { id: definition.id, actor_role: definition.actor_role, level: definition.level, label: definition.label, authority: definition.authority, track: definition.track, clause: definition.clause || null }
  }).filter(Boolean)
  const sanction = sanctions[0] || null
  const factors = (payload.factors || []).map((factor) => {
    const factorId = factor.factor_id ?? factor.factorId ?? factor.id
    const definition = FALLBACK_FACTORS.find((item) => item.id === factorId)
    return {
      id: factorId,
      factor_id: factorId,
      kind: definition?.kind || '',
      label: definition?.label || factorId,
      evidence_required: definition?.evidence_required ?? true,
      evidence_note: factor.evidence_note ?? factor.evidenceNote ?? '',
      evidenceNote: factor.evidence_note ?? factor.evidenceNote ?? '',
      clause: definition?.clause || null,
    }
  })
  const customFactors = (payload.custom_factors ?? payload.customFactors ?? []).map((factor, index) => ({
    id: String(index + 1),
    kind: factor.kind || 'MITIGATING',
    label: String(factor.label || '').trim(),
    evidence_note: String(factor.evidence_note ?? factor.evidenceNote ?? '').trim(),
    evidenceNote: String(factor.evidence_note ?? factor.evidenceNote ?? '').trim(),
    custom: true,
  })).filter((factor) => factor.label)
  const customSanctions = (payload.custom_sanctions ?? payload.customSanctions ?? []).map((sanction, index) => ({
    id: String(index + 1),
    label: String(sanction.label || '').trim(),
    severity: sanction.severity || '',
    custom: true,
  })).filter((sanction) => sanction.label)
  const followupIds = payload.followup_ids ?? payload.followupIds ?? []
  const followups = followupIds.map((id) => {
    const definition = FALLBACK_FOLLOWUPS.find((item) => item.id === id)
    return { id, outcome: definition?.outcome || payload.outcome || '', label: definition?.label || id, clause: definition?.clause || null }
  })
  const firstBasis = violations[0] || ethicsViolations[0] || null
  const legalBasis = firstBasis
    ? (violations.length
      ? { violation_id: firstBasis.id, violation_label: firstBasis.label, clause: firstBasis.clause, regulation_id: firstBasis.regulation_id, regulation_title: firstBasis.regulation_title, regulation_number: firstBasis.regulation_number, version_id: firstBasis.version_id, review_status: firstBasis.review_status }
      : { ethics_violation_id: firstBasis.id, ethics_violation_label: firstBasis.label, clause: firstBasis.clause, regulation_id: firstBasis.regulation_id, regulation_title: firstBasis.regulation_title, regulation_number: firstBasis.regulation_number, version_id: firstBasis.version_id, review_status: firstBasis.review_status })
    : null
  return {
    id: existing?.id || `analysis-${Date.now()}`,
    party_id: partyId,
    partyId: String(partyId),
    outcome: payload.outcome,
    track: payload.track,
    violation_id: violationIds[0] || '',
    violation_label: violations[0]?.label || '',
    violation_ids: violationIds,
    violations,
    ethics_violation_id: ethicsViolationIds[0] || '',
    ethics_violation_label: ethicsViolations[0]?.label || '',
    ethics_violation_ids: ethicsViolationIds,
    ethics_violations: ethicsViolations,
    sanction_id: sanctionIds[0] || '',
    sanction,
    sanction_ids: sanctionIds,
    sanctions,
    deliberation_note: payload.deliberation_note || '',
    master_version_id: payload.master_version_id || legalBasis?.version_id || 'PM55_V1',
    review_status: legalBasis?.review_status || 'PENDING_LEGAL_APPROVAL',
    legal_basis: legalBasis,
    factors,
    custom_factors: customFactors,
    custom_sanctions: customSanctions,
    followups,
    followup_ids: followupIds,
    created_by: { id: 1, name: 'Satgas A' },
    created_at: existing?.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }
}

function normalizeAnalysesPayload(result) {
  return {
    ...result,
    analyses: (result.analyses || []).map(normalizeAnalysis),
    terlapor: (result.terlapor || []).map((item) => ({
      ...item,
      partyId: String(item.party_id ?? item.partyId ?? ''),
      party_id: item.party_id ?? item.partyId,
    })),
  }
}

export async function getAnalyses(caseId) {
  if (!useMock) {
    const result = await apiRequest(`/api/cases/${caseId}/analyses`)
    return normalizeAnalysesPayload(result)
  }
  const detail = getMutableCaseDetail(caseId)
  const analyses = (detail.analyses || []).map(normalizeAnalysis)
  const terlapor = (detail.parties || [])
    .filter((party) => party.partyType === 'TERLAPOR' || party.party_type === 'TERLAPOR')
    .map((party) => ({
      party_id: party.id,
      partyId: String(party.id),
      name: party.name || '',
      category: party.category || '',
      analyzed: analyses.some((analysis) => String(analysis.partyId) === String(party.id)),
    }))
  const analyzedCount = terlapor.filter((item) => item.analyzed).length
  return mockResponse({
    analyses,
    terlapor,
    analyzed_count: analyzedCount,
    total_terlapor: terlapor.length,
    complete: analyzedCount === terlapor.length,
  })
}

export async function saveAnalysis(caseId, payload) {
  const rawViolationIds = payload.violation_ids ?? payload.violationIds ?? (payload.violation_id ? [payload.violation_id] : payload.violationId ? [payload.violationId] : [])
  const violationIds = Array.from(new Set(rawViolationIds.filter(Boolean)))
  const rawEthicsViolationIds = payload.ethics_violation_ids ?? payload.ethicsViolationIds ?? (payload.ethics_violation_id ? [payload.ethics_violation_id] : payload.ethicsViolationId ? [payload.ethicsViolationId] : [])
  const ethicsViolationIds = Array.from(new Set(rawEthicsViolationIds.filter(Boolean)))
  const rawSanctionIds = payload.sanction_ids ?? payload.sanctionIds ?? (payload.sanction_id ? [payload.sanction_id] : payload.sanctionId ? [payload.sanctionId] : [])
  const sanctionIds = Array.from(new Set(rawSanctionIds.filter(Boolean)))
  if (!useMock) {
    const view = await apiRequest(`/api/cases/${caseId}/analyses`, { method: 'PUT', body: JSON.stringify({
      party_id: Number(payload.party_id ?? payload.partyId),
      outcome: payload.outcome,
      track: payload.track,
      violation_ids: violationIds,
      ethics_violation_ids: ethicsViolationIds,
      sanction_ids: sanctionIds,
      deliberation_note: payload.deliberation_note ?? payload.deliberationNote ?? '',
      master_version_id: payload.master_version_id ?? payload.masterVersionId ?? '',
      factors: (payload.factors || []).map((factor) => ({
        factor_id: factor.factor_id ?? factor.factorId ?? factor.id,
        evidence_note: factor.evidence_note ?? factor.evidenceNote ?? '',
      })),
      custom_factors: (payload.custom_factors ?? payload.customFactors ?? []).map((factor) => ({
        kind: factor.kind,
        label: String(factor.label || '').trim(),
        evidence_note: String(factor.evidence_note ?? factor.evidenceNote ?? '').trim(),
      })).filter((factor) => factor.label),
      custom_sanctions: (payload.custom_sanctions ?? payload.customSanctions ?? []).map((sanction) => ({
        label: String(sanction.label || '').trim(),
        severity: sanction.severity || '',
      })).filter((sanction) => sanction.label),
      followup_ids: payload.followup_ids ?? payload.followupIds ?? [],
    }) })
    return normalizeAnalysis(view)
  }
  return updateMockCase(caseId, (detail) => {
    if (detail.status !== 'PEMERIKSAAN') {
      const error = new Error('Analisis hanya dapat disimpan saat kasus berada pada tahap Pemeriksaan.')
      error.status = 409
      throw error
    }
    const list = detail.analyses || []
    const partyId = Number(payload.party_id ?? payload.partyId)
    const existing = list.find((item) => String(item.party_id ?? item.partyId) === String(partyId))
    const next = mockAnalysisView(payload, existing)
    detail.analyses = existing
      ? list.map((item) => String(item.party_id ?? item.partyId) === String(partyId) ? next : item)
      : [...list, next]
    addActivity(detail, `Analisis terlapor ${partyId} disimpan`)
  })
}

export async function saveConclusion(id, payload) {
  if (!useMock) {
    const recommendations = (payload.recommendations || []).map((rec) => {
      if (rec.followup_id || rec.followupId) return { followup_id: rec.followup_id || rec.followupId }
      return {
        category: rec.category || recommendationCodes[rec.categoryLabel] || rec.categoryCode || '',
        severity: rec.severity || severityCodes[rec.severityLabel] || rec.severityCode || '',
        description: rec.description || '',
      }
    })
    // R26: hasil kesimpulan diturunkan backend dari agregat analisis per
    // terlapor; klien tidak lagi mengirim field result.
    return apiRequest(`/api/cases/${id}/conclusion`, { method: 'POST', body: JSON.stringify({
      summary: payload.basis || '',
      recommendations,
    }) })
  }
  return updateMockCase(id, (detail) => {
    // R26: paritas mock dengan backend — hasil diturunkan dari analisis per
    // terlapor (ada minimal satu TERBUKTI → TERBUKTI; selain itu TIDAK_TERBUKTI).
    const derivedResult = (detail.analyses || []).some((analysis) => analysis.outcome === 'TERBUKTI') ? 'TERBUKTI' : 'TIDAK_TERBUKTI'
    const recommendations = (payload.recommendations || []).map((rec) => {
      if (rec.followup_id || rec.followupId) {
        const id = rec.followup_id || rec.followupId
        const definition = FALLBACK_FOLLOWUPS.find((item) => item.id === id)
        return { id: `rec-${id}`, followupId: id, followup_id: id, label: definition?.label || id, outcome: definition?.outcome || '', description: '' }
      }
      return {
        id: rec.id || `legacy-${Date.now()}`,
        categoryCode: rec.category || rec.categoryCode || recommendationCodes[rec.categoryLabel] || '',
        severityCode: rec.severity || rec.severityCode || severityCodes[rec.severityLabel] || '',
        categoryLabel: recommendationLabels[rec.category || rec.categoryCode] || rec.categoryLabel || '',
        severityLabel: severityLabels[rec.severity || rec.severityCode] || rec.severityLabel || '',
        description: rec.description || '',
      }
    })
    detail.conclusion = {
      ...detail.conclusion,
      result: derivedResult,
      basis: payload.basis || '',
      recommendations,
      category: recommendations[0]?.categoryLabel || '',
      severity: recommendations[0]?.severityLabel || '',
      submitted: false,
    }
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
    name_restored: Boolean(payload.nameRestored),
    note: payload.method || '',
  }) })
  return updateMockCase(id, (detail) => {
    detail.delivery = { ...payload, recordedAt: new Date().toISOString() }
    detail.deliveries = [...(detail.deliveries || []), { id: `delivery-${Date.now()}`, delivered_to: payload.recipient, delivered_at: payload.date, name_restored: Boolean(payload.nameRestored), note: payload.method || '' }]
    detail.can_close = detail.decision?.outcome === 'Tidak terbukti' ? Boolean(payload.nameRestored) || Boolean(detail.delivery?.nameRestored) : true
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

function normalizeDecisionReview(review) {
  if (!review) return null
  return {
    result: review.result || '',
    resultLabel: review.result_label || review.resultLabel || REVIEW_RESULT_LABELS[review.result] || '',
    note: review.note || [review.victim_identified, review.witness_identified, review.initial_evidence_note].filter(Boolean).join('\n'),
  }
}

export async function getDecisionView(id) {
  if (!useMock) {
    const result = await apiRequest(`/api/cases/${id}/decision-view`)
    const recommendations = (result.conclusion.recommendations || []).map(normalizeRecommendation)
    const first = recommendations[0]
    return {
      id: String(result.id),
      caseNumber: result.case_number,
      violationType: (result.violation_types || []).map((code) => violenceLabels[code] || code).join(', ') || 'Belum ditentukan',
      channel: channelLabels[result.channel] || result.channel,
      reportedAt: displayDate(result.created_at),
      assignedTo: memberName(result.assigned_to) || 'Belum ada',
      status: result.status,
      review: normalizeDecisionReview(result.review),
      analyses: (result.analyses || []).map(normalizeAnalysis),
      conclusion: {
        result: result.conclusion.result,
        category: first?.categoryLabel || '',
        severity: first?.severityLabel || '',
        basis: result.conclusion.summary,
        submittedAt: displayDate(result.submitted_at || result.conclusion.submitted_at),
        recommendations,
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
      decision: result.decision ? normalizeDecision({ ...result.decision, status: result.status }) : null,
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
  const recommendations = (detail.conclusion.recommendations || []).map(normalizeRecommendation)
  return mockResponse({
    id: detail.id,
    caseNumber: detail.caseNumber,
    violationType: detail.violationType,
    channel: detail.channel,
    reportedAt: detail.createdAt,
    assignedTo: detail.assignedTo,
    status: detail.status,
    review: detail.review ? normalizeDecisionReview({
      result: detail.review.result,
      result_label: detail.review.resultLabel,
      note: detail.review.summary,
    }) : null,
    analyses: (detail.analyses || []).map(normalizeAnalysis),
    conclusion: {
      result: detail.conclusion.result,
      category: detail.conclusion.category,
      severity: detail.conclusion.severity,
      basis: detail.conclusion.basis,
      submittedAt: '2026-10-10',
      recommendations,
    },
    attachments: evidenceAttachments,
    decision: normalizeDecision({ ...detail.decision, status: detail.status }),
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
      followUp: 'Menunggu penyampaian hasil',
      status: 'KEPUTUSAN',
    }
    detail.status = 'KEPUTUSAN'
    detail.can_close = false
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
        outcome: index % 2 ? 'Tidak terbukti' : 'Terbukti dengan sanksi',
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

// getAssignmentLetter mengembalikan metadata Surat Tugas terbaru sebuah kasus,
// atau null bila kasus belum memiliki surat tugas.
export async function getAssignmentLetter(caseId) {
  if (useMock) return null
  try {
    const letter = await apiRequest(`/api/cases/${caseId}/assignment-letter`)
    return {
      id: String(letter.id),
      letterNumber: letter.letter_number,
      letterDate: letter.letter_date,
      chairName: letter.chair_name,
      issuedAt: letter.issued_at,
      signedAt: letter.signed_at || null,
      members: (letter.members || []).map((member) => ({
        userId: String(member.user_id),
        name: member.name,
        nip: member.nip || '',
        description: member.description,
      })),
    }
  } catch (error) {
    if (error.status === 404) return null
    throw error
  }
}

// downloadAssignmentLetter mengunduh PDF Surat Tugas (unduhan dicatat di audit).
export async function downloadAssignmentLetter(caseId) {
  if (useMock) throw new Error('Surat tugas tidak tersedia pada mode demo.')
  return apiRequestBlob(`/api/cases/${caseId}/assignment-letter/pdf`)
}

// Berita Acara Pengaduan dibuat sistem dari data kasus (format template
// "[Draft] BAP Kasus.docx") dan disimpan sebagai berkas BAI.
function requireBackend() {
  if (useMock) throw new Error('Berita acara hanya dapat dibuat saat aplikasi terhubung ke backend.')
}

// getMinutesDraft mengambil isian form berita acara: isian terakhir yang
// tersimpan, atau draf dari data kasus bila belum ada / fresh = true.
export async function getMinutesDraft(caseId, { fresh = false } = {}) {
  requireBackend()
  const draft = await apiRequest(`/api/cases/${caseId}/minutes/draft${fresh ? '?fresh=1' : ''}`)
  return {
    ...draft,
    accused: draft.accused || [],
    victims: draft.victims || [],
    incidents: draft.incidents || [],
  }
}

export async function previewMinutes(caseId, minutes) {
  requireBackend()
  return apiRequestBlob(`/api/cases/${caseId}/minutes/preview`, {
    method: 'POST',
    body: JSON.stringify(minutes),
  })
}

export async function saveMinutes(caseId, minutes) {
  requireBackend()
  return apiRequest(`/api/cases/${caseId}/minutes`, {
    method: 'POST',
    body: JSON.stringify(minutes),
  })
}

export { mockCases }
