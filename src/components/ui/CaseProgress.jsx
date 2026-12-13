import StatusBadge from './StatusBadge'

const stateColor = {
  done: 'var(--accent)',
  active: 'var(--accent)',
  skipped: '#cbd5e1',
  pending: '#e7e5e4',
}

/**
 * CaseProgress menampilkan progress kasus dari data BE (workflow.Progress).
 *
 * Daftar tahap TIDAK boleh di-hardcode di sini: sumber kebenarannya adalah
 * backend agar putusan ditetapkan langsung 100% (revisi #22/R4).
 */
export default function CaseProgress({ progress, status }) {
  if (!progress || !Array.isArray(progress.steps) || progress.steps.length === 0) return null

  const total = progress.total_step || progress.steps.length
  const current = Math.min(progress.current_step || 0, total)
  const percent = total > 0 ? Math.round((current / total) * 100) : 0

  return (
    <section aria-label="Kemajuan kasus" style={{ marginTop: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 10 }}>
        <strong>Kemajuan penanganan</strong>
        <span style={{ color: 'var(--muted)', fontSize: 13 }}>
          {percent}%{progress.finished ? ' · selesai' : ''}
        </span>
      </div>
      <div
        style={{ height: 10, borderRadius: 999, background: '#e7e5e4', overflow: 'hidden' }}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div style={{ width: `${percent}%`, height: '100%', background: 'var(--accent)', transition: 'width .3s' }} />
      </div>
      <ol style={{ listStyle: 'none', padding: 0, margin: '16px 0 0', display: 'grid', gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))`, gap: 8 }}>
        {progress.steps.map((step) => (
          <li key={step.key} style={{ textAlign: 'center', fontSize: 12 }}>
            <div
              title={step.state}
              style={{
                height: 12,
                borderRadius: 6,
                marginBottom: 8,
                background: stateColor[step.state] || stateColor.pending,
                border: step.state === 'active' ? '2px solid var(--accent)' : 'none',
                opacity: step.state === 'skipped' ? 0.6 : 1,
              }}
            />
            <span style={{ color: step.state === 'pending' ? 'var(--muted)' : 'var(--text)', textDecoration: step.state === 'skipped' ? 'line-through' : 'none' }}>
              {step.label}
            </span>
          </li>
        ))}
      </ol>
      {status === 'SELESAI' && (
        <p style={{ marginTop: 12 }}><StatusBadge status="SELESAI" /> <span style={{ color: 'var(--muted)', fontSize: 13 }}>Kasus telah ditutup dan bersifat hanya-baca.</span></p>
      )}
    </section>
  )
}
