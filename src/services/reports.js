import { apiRequest } from './apiClient'
import { mockResponse } from './mock'
const useMock = import.meta.env.VITE_USE_MOCK !== 'false'
const categoryCodes = {
  Mahasiswa: 'MAHASISWA',
  Dosen: 'DOSEN',
  'Tenaga kependidikan': 'TENAGA_KEPENDIDIKAN',
  Lainnya: 'LAINNYA',
}
const genderCodes = { Perempuan: 'PEREMPUAN', 'Laki-laki': 'LAKI_LAKI', Lainnya: 'LAINNYA' }

function mapPerson(person = {}) {
  return {
    name: person.name || '',
    gender: genderCodes[person.gender] || person.gender || '',
    category: categoryCodes[person.status] || person.status || '',
    id_number: person.identity || '',
    institution: person.campus || '',
    faculty: person.faculty || '',
    program: person.program || '',
    contact: person.contact || '',
    relation_to_other: person.relation || '',
    birth_info: person.birth || '',
  }
}

// ReporterInput di backend tidak mengenal contact/relation_to_other
// (backend menolak field tak dikenal), jadi pelapor dipetakan terpisah.
// birth_info dan relation_to_victim opsional, untuk Berita Acara.
function mapReporter(person = {}) {
  return {
    name: person.name || '',
    age: person.age ? Number(person.age) : null,
    gender: genderCodes[person.gender] || person.gender || '',
    category: categoryCodes[person.status] || person.status || '',
    id_number: person.identity || '',
    institution: person.campus || '',
    faculty: person.faculty || '',
    program: person.program || '',
    phone: person.whatsapp || '',
    email: person.email || '',
    birth_info: person.birth || '',
    relation_to_victim: person.relationToVictim || '',
  }
}

function mapPortalReport(data) {
  return {
    // Hubungan dengan korban hanya relevan bila pelapor bukan korban.
    reporter: { ...mapReporter(data.reporter), ...(data.reporterIsVictim ? { relation_to_victim: '' } : {}) },
    reporter_is_victim: Boolean(data.reporterIsVictim),
    victim: data.reporterIsVictim ? null : mapPerson(data.victim),
    accused: (data.parties || []).map(mapPerson),
    incidents: (data.incidents || []).map((incident) => ({
      date_start: incident.dateStart,
      date_end: incident.dateEnd || '',
      location: incident.location,
      description: incident.description,
      time_info: incident.time || '',
    })),
    violation_types: (data.violationTypes || []).map((value) => value?.id || value),
    evidence_links: (data.evidenceLinks || []).map((link) => ({
      url: link.url,
      note: link.note || '',
    })),
    witnesses: (data.witnesses || []).map((witness) => ({
      name: witness.name,
      contact: witness.contact || '',
      involvement: witness.involvement || '',
      note: witness.note || '',
    })),
    additional_description: data.evidence.additionalDescription || '',
    reported_elsewhere: Boolean(data.evidence.reportedElsewhere),
    reported_to: data.evidence.reportedToIsOther
      ? (data.evidence.reportedToOther || '')
      : (data.evidence.reportedTo || ''),
    expectation: data.evidence.expectation || '',
    consent: Boolean(data.consent),
    consent_text_version: data.consentVersion || '1.0',
  }
}

function mapStatus(result) {
  const deadlineLabel = result.deadline
    ? result.deadline.days_left < 0
      ? `Lewat ${Math.abs(result.deadline.days_left)} hari`
      : `Sisa ${result.deadline.days_left} hari`
    : 'Tidak ada tenggat aktif'
  return {
    caseNumber: result.case_number?.trim(),
    stage: result.stage,
    status: result.status,
    statusLabel: result.status_label,
    progress: result.progress || null,
    deadline: result.deadline || null,
    deadlineLabel,
    noteForReporter: result.note_for_reporter || '',
    canComplete: Boolean(result.can_complete),
  }
}

export async function createReport(formData, captchaToken) {
  if (useMock) return mockResponse({ caseNumber: '20481735', pin: '493027' }, 500)
  const payload = JSON.parse(formData.get('data'))
  const request = new FormData()
  request.append('payload', JSON.stringify(mapPortalReport(payload)))
  for (const file of formData.getAll('evidences')) request.append('evidences', file)
  const result = await apiRequest('/api/reports', {
    method: 'POST',
    body: request,
    headers: captchaToken ? { 'X-Captcha-Token': captchaToken } : undefined,
  })
  return { caseNumber: result.case_number?.trim(), pin: result.pin }
}
export async function getReportStatus(ticket, pin) {
  if (useMock) {
    return mockResponse({
      caseNumber: ticket,
      status: 'PEMERIKSAAN',
      stage: 4,
      deadline: {
        due_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        days_left: 7,
      },
    }, 450)
  }
  return mapStatus(await apiRequest('/api/status', { method: 'POST', body: JSON.stringify({ case_number: ticket, pin }) }))
}
export async function completeReport(ticket, payload) {
  if (useMock) return mockResponse({ ok: true }, 400)
  return apiRequest(`/api/reports/${ticket}/complete`, { method: 'PUT', body: payload })
}
