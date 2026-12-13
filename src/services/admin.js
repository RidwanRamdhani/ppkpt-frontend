import { apiRequest } from './apiClient'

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
  return (result.items || []).map((user) => ({ id: String(user.id), name: user.name, username: user.username }))
}

export async function assignCase(id, userId, note = '', reviewDueAt, examDueAt) {
  return apiRequest(`/api/cases/${id}/assign`, {
    method: 'POST',
    body: JSON.stringify({
      user_id: Number(userId),
      note,
      review_due_at: reviewDueAt,
      exam_due_at: examDueAt,
    }),
  })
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
