import { apiRequest, apiRequestBlob } from './apiClient'

// Layanan khusus role ADMIN (Fase 1 revisi #8, #9, #16).
// Tidak memakai mock: fitur admin hanya masuk akal terhadap backend sungguhan.

function mapCase(row) {
  return {
    id: String(row.id),
    caseNumber: row.case_number?.trim() || '',
    violationTypes: (row.violation_types || []).join(', '),
    channel: row.channel,
    status: row.status,
    createdAt: row.created_at,
    assignedTo: row.assigned_to?.name || '',
  }
}

export async function getUnassignedCases({ page = 1, pageSize = 20 } = {}) {
  const params = new URLSearchParams({
    assigned: 'none',
    page: String(page),
    page_size: String(pageSize),
  })
  const result = await apiRequest(`/api/cases?${params.toString()}`)
  return {
    items: (result.items || []).map(mapCase),
    total: result.total || 0,
    page: result.page || page,
    pageSize: result.page_size || pageSize,
  }
}

export async function listSatgas() {
  const result = await apiRequest('/api/admin/users?role=SATGAS')
  return (result.items || []).map((user) => ({
    id: String(user.id),
    name: user.name,
    username: user.username,
    nip: user.nip || '',
  }))
}

// assignmentBody menyusun body POST /assign dan /assignment-letter/preview.
// Pratinjau dan penyimpanan memakai body yang sama sehingga dokumen yang
// disimpan identik dengan yang dipratinjau admin.
function assignmentBody(payload) {
  const body = {
    user_id: Number(payload.userId),
    note: payload.note || '',
    review_due_at: payload.reviewDueAt,
    exam_due_at: payload.examDueAt,
  }
  if (payload.letter) {
    body.letter = {
      letter_number: payload.letter.letterNumber,
      letter_date: payload.letter.letterDate,
      chair_name: payload.letter.chairName,
      chair_nip: payload.letter.chairNip,
      members: payload.letter.members.map((member) => ({
        user_id: Number(member.userId),
        nip: member.nip || '',
      })),
    }
  }
  return JSON.stringify(body)
}

function mapLetter(letter) {
  if (!letter) return null
  return {
    id: String(letter.id),
    letterNumber: letter.letter_number,
    letterDate: letter.letter_date,
    chairName: letter.chair_name,
    chairNip: letter.chair_nip,
    issuedAt: letter.issued_at,
    status: letter.status,
    signedAt: letter.signed_at || null,
    members: (letter.members || []).map((member) => ({
      userId: String(member.user_id),
      name: member.name,
      nip: member.nip || '',
      description: member.description,
    })),
  }
}

// assignCase menyimpan penugasan sekaligus menerbitkan Surat Tugas yang
// kemudian dikirim backend ke email setiap petugas.
export async function assignCase(id, payload) {
  const result = await apiRequest(`/api/cases/${id}/assign`, {
    method: 'POST',
    body: assignmentBody(payload),
  })
  return { ...result, letter: mapLetter(result?.letter) }
}

// previewAssignmentLetter merender PDF Surat Tugas tanpa menyimpan apa pun.
export async function previewAssignmentLetter(id, payload) {
  return apiRequestBlob(`/api/cases/${id}/assignment-letter/preview`, {
    method: 'POST',
    body: assignmentBody(payload),
  })
}

// uploadSignedLetter mengunggah PDF Surat Tugas yang sudah ditandatangani
// Ketua Satgas. Setelah tersimpan, backend mengirimkannya ke setiap petugas.
export async function uploadSignedLetter(caseId, file) {
  const form = new FormData()
  form.append('file', file)
  return mapLetter(await apiRequest(`/api/cases/${caseId}/assignment-letter/signed`, {
    method: 'POST',
    body: form,
  }))
}

// getPendingLetters mengambil surat tugas yang belum ditandatangani.
export async function getPendingLetters() {
  const result = await apiRequest('/api/admin/assignment-letters/pending')
  return (result.items || []).map((item) => ({
    caseId: String(item.case_id),
    caseNumber: item.case_number,
    ...mapLetter(item),
  }))
}

// downloadLetterDraft mengunduh draf Surat Tugas (belum bertanda tangan)
// untuk dicetak dan ditandatangani.
export async function downloadLetterDraft(caseId) {
  return apiRequestBlob(`/api/cases/${caseId}/assignment-letter/pdf?draft=1`)
}

// getLetterDefaults mengambil Ketua Satgas pada surat tugas terakhir.
export async function getLetterDefaults() {
  const result = await apiRequest('/api/admin/assignment-letter-defaults')
  return { chairName: result?.chair_name || '', chairNip: result?.chair_nip || '' }
}

export async function getAssignments(id) {
  const result = await apiRequest(`/api/cases/${id}/assignments`)
  return (result.items || []).map((item) => ({
    id: String(item.id),
    assignedTo: item.assigned_to?.name || '',
    assignedBy: item.assigned_by?.name || '',
    note: item.note || '',
    assignedAt: item.assigned_at,
  }))
}

export async function getAuditActions() {
  const result = await apiRequest('/api/admin/audit-logs/actions')
  return result.items || []
}

export async function getAuditLogs({ username = '', action = '', dateFrom = '', dateTo = '', page = 1, pageSize = 25 } = {}) {
  const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) })
  if (username) params.set('username', username)
  if (action) params.set('action', action)
  if (dateFrom) params.set('date_from', dateFrom)
  if (dateTo) params.set('date_to', dateTo)
  const result = await apiRequest(`/api/admin/audit-logs?${params.toString()}`)
  return {
    items: result.items || [],
    total: result.total || 0,
    page: result.page || page,
    pageSize: result.page_size || pageSize,
  }
}
