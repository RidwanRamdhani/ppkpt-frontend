import { useDeadlineCountdown } from '../../utils/deadline'

// state berasal dari backend (DeadlineView.State): NORMAL, MENDEKATI, MELEWATI.
// Warna mengikuti state tersebut agar konsisten dengan aturan needs_action.
const stateClasses = {
  MENDEKATI: 'deadline-cell--near',
  MELEWATI: 'deadline-cell--overdue',
}

// DeadlineCell menampilkan sisa waktu tenggat sebagai sel tabel. Label
// dihitung ulang tiap menit lewat useDeadlineCountdown; warna memakai state
// dari backend. Tenggat kosong (status tanpa tenggat aktif) tampil "—".
export default function DeadlineCell({ deadline }) {
  const { label, dueDate } = useDeadlineCountdown(deadline?.due_at)
  if (!deadline?.due_at) return <td>—</td>
  return (
    <td>
      <span
        className={`deadline-cell ${stateClasses[deadline.state] || 'deadline-cell--normal'}`}
        title={dueDate ? `Tenggat ${dueDate}` : undefined}
      >
        {label}
      </span>
    </td>
  )
}
