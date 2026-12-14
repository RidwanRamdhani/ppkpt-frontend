import { useEffect, useState } from 'react'

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

// WIB tidak memakai DST, jadi offset tetap aman untuk menghitung hari kalender
// yang sama dengan backend (internal/deadline).
function wibDayStart(date) {
  const shifted = new Date(date.getTime() + WIB_OFFSET_MS)
  return Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate())
}

export function getDaysLeft(dueAt, now = new Date()) {
  if (!dueAt) return null
  const due = new Date(dueAt)
  if (Number.isNaN(due.getTime())) return null
  return Math.round((wibDayStart(due) - wibDayStart(now)) / DAY_MS)
}

// todayWIB mengembalikan tanggal kalender WIB (YYYY-MM-DD) agar batas input
// selaras dengan validasi backend, terlepas dari zona waktu perangkat.
export function todayWIB() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

export function formatDeadlineLabel(daysLeft) {
  if (daysLeft == null) return 'Tidak ada tenggat aktif'
  if (daysLeft < 0) return `Lewat ${Math.abs(daysLeft)} hari`
  if (daysLeft === 0) return 'Jatuh tempo hari ini'
  return `Sisa ${daysLeft} hari`
}

export function formatDueDate(dueAt) {
  if (!dueAt) return ''
  const due = new Date(dueAt)
  if (Number.isNaN(due.getTime())) return ''
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeZone: 'Asia/Jakarta',
  }).format(due)
}

// Menghitung ulang label secara berkala agar angka benar-benar countdown,
// bukan snapshot dari server yang hanya berubah saat halaman di-refresh.
export function useDeadlineCountdown(dueAt) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    if (!dueAt) return undefined
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [dueAt])

  const daysLeft = getDaysLeft(dueAt, now)
  return {
    daysLeft,
    label: formatDeadlineLabel(daysLeft),
    dueDate: formatDueDate(dueAt),
  }
}
