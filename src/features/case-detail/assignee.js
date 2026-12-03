// Penanggung jawab kasus bisa berupa string (data lama/mock) atau object
// { id, name, username } dari API. Helper ini menormalkannya untuk ditampilkan.
export function assigneeName(assignee) {
  if (!assignee) return ''
  if (typeof assignee === 'string') return assignee
  return assignee.name || assignee.username || ''
}
