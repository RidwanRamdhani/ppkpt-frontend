import { useState } from 'react'
import Button from '../../components/ui/Button'
import FileUpload from '../../components/ui/FileUpload'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import { addCaseEvidence, addExaminationSession, continueReview, saveReview } from '../../services/cases'
import { useDeadlineCountdown } from '../../utils/deadline'

const emptySession = { date: '', partyId: '', party: '', summary: '' }
const BAI_UPLOAD_STATUSES = ['PENELAAHAN', 'PEMERIKSAAN', 'REKOMENDASI']

function formatSize(bytes) {
  if (!bytes) return '—'
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

export default function CaseReviewTab({ caseData, canEdit, onAction }) {
  const [summary, setSummary] = useState(caseData.review?.summary || '')
  const [sessions, setSessions] = useState(emptySession)
  const [showSessionForm, setShowSessionForm] = useState(false)
  const [minutesFiles, setMinutesFiles] = useState([])
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const parties = caseData.parties || []
  const status = caseData.status
  const isReviewStage = status === 'PENELAAHAN'
  const isExamStage = status === 'PEMERIKSAAN'
  const canReview = canEdit && isReviewStage
  const canExamine = canEdit && isExamStage
  const canUploadMinutes = canEdit && BAI_UPLOAD_STATUSES.includes(status)
  const hasReviewNotes = Boolean(caseData.review?.summary)
  const baiFiles = (caseData.evidences || []).filter((file) => file.category === 'BAI')

  const dueAt = caseData.deadline?.due_at || (isExamStage ? caseData.exam_due_at : caseData.review_due_at)
  const hasActiveDeadline = Boolean(dueAt && (isReviewStage || isExamStage))
  const { daysLeft, label: deadlineText, dueDate } = useDeadlineCountdown(hasActiveDeadline ? dueAt : null)
  const maxDays = isExamStage ? 30 : 7
  const progress = daysLeft == null ? 0 : Math.min(100, Math.max(0, ((maxDays - daysLeft) / maxDays) * 100))
  const deadlineTitle = isExamStage ? 'Tenggat pemeriksaan' : 'Tenggat penelaahan'

  async function runReviewAction(action, successMessage, onSuccess) {
    if (busy) return false
    setBusy(true)
    setActionError('')
    setNotice('')
    try {
      const saved = await onAction(action, successMessage, setActionError)
      if (saved) {
        onSuccess?.()
        setNotice(successMessage)
      }
      return saved
    } finally {
      setBusy(false)
    }
  }

  async function saveReviewNotes() {
    await runReviewAction(
      () => saveReview(caseData.id, { summary }),
      'Hasil penelaahan berhasil disimpan.',
    )
  }

  async function continueToExam() {
    await runReviewAction(
      () => continueReview(caseData.id),
      'Kasus dilanjutkan ke tahap pemeriksaan.',
      () => setShowSessionForm(false),
    )
  }

  async function submitSession(event) {
    event.preventDefault()
    setError('')
    if (!canExamine) {
      setError('Sesi pemeriksaan hanya dapat dicatat saat status PEMERIKSAAN.')
      return
    }
    if (!sessions.date || !sessions.partyId || !sessions.summary.trim()) {
      setError('Lengkapi semua informasi sesi pemeriksaan.')
      return
    }
    await runReviewAction(
      () => addExaminationSession(caseData.id, sessions),
      'Sesi pemeriksaan berhasil ditambahkan.',
      () => {
        setSessions(emptySession)
        setShowSessionForm(false)
      },
    )
  }

  async function uploadMinutes() {
    if (!canUploadMinutes || minutesFiles.length === 0) return
    await runReviewAction(
      async () => {
        const formData = new FormData()
        minutesFiles.forEach((file) => formData.append('evidences', file))
        await addCaseEvidence(caseData.id, formData, 'BAI')
      },
      'Berita acara berhasil diunggah.',
      () => setMinutesFiles([]),
    )
  }

  return <div className="case-tab-stack">
    {actionError && <div role="alert" className="case-alert case-alert-error">{actionError}</div>}
    {notice && <div role="status" className="case-alert case-alert-success">{notice}</div>}

    {hasActiveDeadline && <section className="card case-tab-card">
      <header className="case-section-heading"><h2>{deadlineTitle}</h2><span className="deadline-badge" title={dueDate ? `Jatuh tempo ${dueDate}` : undefined}>{deadlineText}</span></header>
      <div className="deadline-track" role="progressbar" aria-label={`Progres ${deadlineTitle.toLowerCase()}`} aria-valuenow={progress} aria-valuemin="0" aria-valuemax="100"><span style={{ width: `${progress}%` }} /></div>
    </section>}

    <section className="card case-tab-card">
      <h2>Penelaahan</h2>
      <Textarea label="Hasil penelaahan" id="review-summary" value={summary} disabled={!canReview} placeholder="Catat ringkasan hasil penelaahan" onChange={(event) => setSummary(event.target.value)} />
      {canReview && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 12 }}>
        <Button variant="outline" disabled={busy} onClick={saveReviewNotes}>Simpan penelaahan</Button>
        <Button disabled={!hasReviewNotes || busy} onClick={continueToExam}>{busy ? 'Memproses...' : 'Lanjut ke pemeriksaan'}</Button>
        {!hasReviewNotes && <span className="muted-copy">Simpan hasil penelaahan terlebih dahulu.</span>}
      </div>}
      {isReviewStage && !canEdit && <p className="muted-copy" style={{ marginTop: 12 }}>Hanya Satgas penanggung jawab yang dapat mengubah penelaahan.</p>}
      {!isReviewStage && <p className="muted-copy" style={{ marginTop: 12 }}>Catatan penelaahan hanya dapat diubah saat status PENELAAHAN.</p>}
    </section>

    <section className="card case-tab-card">
      <header className="case-section-heading"><h2>Sesi pemeriksaan</h2>{canExamine && <Button variant="outline" disabled={busy} onClick={() => setShowSessionForm((value) => !value)}>{showSessionForm ? 'Tutup form' : '+ Tambah sesi'}</Button>}</header>
      {!isExamStage && <p className="muted-copy">Sesi pemeriksaan dapat dicatat setelah kasus dilanjutkan ke tahap pemeriksaan.</p>}
      {isExamStage && !canEdit && <p className="muted-copy">Hanya Satgas penanggung jawab yang dapat menambah sesi pemeriksaan.</p>}
      {caseData.review?.sessions?.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Tanggal</th><th>Pihak diperiksa</th><th>Pemeriksa</th><th>Ringkasan</th></tr></thead><tbody>{caseData.review.sessions.map((session) => <tr key={session.id}><td>{session.date}</td><td>{session.party}</td><td>{session.reviewer}</td><td>{session.summary}</td></tr>)}</tbody></table></div> : <p className="muted-copy">Belum ada sesi pemeriksaan yang dicatat.</p>}
      {canExamine && showSessionForm && <form className="case-subform" onSubmit={submitSession}><div className="case-form-grid"><Input label="Tanggal *" id="session-date" type="date" value={sessions.date} onChange={(event) => setSessions((current) => ({ ...current, date: event.target.value }))} /><Select label="Pihak diperiksa *" id="session-party" value={sessions.partyId} disabled={!parties.length} onChange={(event) => {
        const selected = parties.find((party) => String(party.id) === event.target.value)
        setSessions((current) => ({ ...current, partyId: event.target.value, party: selected?.name || '' }))
      }}><option value="">{parties.length ? 'Pilih pihak' : 'Tidak ada pihak terkait'}</option>{parties.map((party) => <option key={party.id} value={party.id}>{party.name} ({party.partyType === 'KORBAN' ? 'Korban' : 'Terlapor'})</option>)}</Select><Textarea label="Ringkasan *" id="session-summary" value={sessions.summary} onChange={(event) => setSessions((current) => ({ ...current, summary: event.target.value }))} /></div>{!parties.length && <p className="muted-copy">Kasus ini belum memiliki pihak yang dapat dipilih untuk sesi pemeriksaan.</p>}{error && <p className="error-text" role="alert">{error}</p>}<Button type="submit" disabled={!parties.length || busy} style={{ marginTop: 12 }}>Simpan sesi</Button></form>}
    </section>

    <section className="card case-tab-card">
      <h2>Berita acara investigasi</h2>
      {canUploadMinutes
        ? <><FileUpload files={minutesFiles} onChange={setMinutesFiles} label="Unggah Berita Acara" disabled={busy} /><Button disabled={minutesFiles.length === 0 || busy} style={{ marginTop: 12 }} onClick={uploadMinutes}>Simpan Berita Acara</Button></>
        : <p className="muted-copy">Berita acara tidak dapat ditambahkan pada tahap kasus ini.</p>}
      {baiFiles.length > 0
        ? <div style={{ marginTop: 16 }}><h3 style={{ fontSize: 15 }}>Berita acara tersimpan</h3><div className="evidence-list">{baiFiles.map((file) => <div className="evidence-row" key={file.id}><div><strong>{file.originalName}</strong><small>{file.uploadedAt} · {formatSize(file.sizeBytes)}</small></div></div>)}</div></div>
        : <p className="muted-copy" style={{ marginTop: 12 }}>Belum ada berita acara yang diunggah.</p>}
    </section>
  </div>
}
