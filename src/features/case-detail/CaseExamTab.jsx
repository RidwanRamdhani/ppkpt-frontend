import { useEffect, useState } from 'react'
import Button from '../../components/ui/Button'
import FileUpload from '../../components/ui/FileUpload'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import { EXAM_TYPE_LABELS, EXAM_TYPES } from '../../constants/options'
import { addCaseEvidence, addExaminationSession } from '../../services/cases'
import { todayWIB, useDeadlineCountdown } from '../../utils/deadline'

const emptySession = { date: '', examType: 'TERLAPOR', source: 'party', partyId: '', witnessId: '', role: '', summary: '' }
const BAI_UPLOAD_STATUSES = ['PENELAAHAN', 'PEMERIKSAAN', 'REKOMENDASI']

function formatSize(bytes) {
  if (!bytes) return '—'
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

function partyId(party) {
  return String(party.id)
}

export default function CaseExamTab({ caseData, canEdit, onAction }) {
  const [sessions, setSessions] = useState(emptySession)
  const [showSessionForm, setShowSessionForm] = useState(false)
  const [minutesFiles, setMinutesFiles] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setSessions(emptySession)
    setShowSessionForm(false)
    setMinutesFiles([])
    setError('')
  }, [caseData.id])

  const parties = caseData.parties || []
  const witnesses = caseData.witnesses || []
  const status = caseData.status
  const isExamStage = status === 'PEMERIKSAAN'
  const canExamine = canEdit && isExamStage
  const canUploadMinutes = canEdit && BAI_UPLOAD_STATUSES.includes(status)
  const baiFiles = (caseData.evidences || []).filter((file) => file.category === 'BAI')
  const sessionList = caseData.review?.sessions || []

  const matchingParties = parties.filter((party) => (party.partyType || party.party_type) === sessions.examType)

  const dueAt = caseData.exam_due_at || (isExamStage ? caseData.deadline?.due_at : null)
  const hasActiveDeadline = Boolean(dueAt && isExamStage)
  const { daysLeft, label: deadlineText, dueDate } = useDeadlineCountdown(hasActiveDeadline ? dueAt : null)
  const maxDays = 30
  const progress = daysLeft == null ? 0 : Math.min(100, Math.max(0, ((maxDays - daysLeft) / maxDays) * 100))

  async function runExamAction(action, successMessage, onSuccess) {
    if (busy) return false
    setBusy(true)
    setError('')
    try {
      const ok = await onAction(action, successMessage)
      if (ok) onSuccess?.()
      return ok
    } finally {
      setBusy(false)
    }
  }

  async function submitSession(event) {
    event.preventDefault()
    setError('')
    if (!canExamine) {
      setError('Sesi pemeriksaan hanya dapat dicatat saat status PEMERIKSAAN.')
      return
    }
    if (!sessions.date || !sessions.summary.trim()) {
      setError('Lengkapi tanggal dan ringkasan sesi pemeriksaan.')
      return
    }
    if (sessions.source === 'witness' && !sessions.witnessId) {
      setError('Pilih saksi yang tercatat di laporan.')
      return
    }
    if (sessions.source === 'party' && !sessions.partyId) {
      setError('Pilih pihak kasus yang diperiksa.')
      return
    }
    const selectedParty = matchingParties.find((party) => partyId(party) === sessions.partyId)
    const selectedWitness = witnesses.find((witness) => String(witness.id) === sessions.witnessId)
    await runExamAction(
      () => addExaminationSession(caseData.id, {
        ...sessions,
        party: sessions.source === 'witness' ? (selectedWitness?.name || 'Saksi laporan') : (selectedParty?.name || 'Pihak kasus'),
      }),
      'Sesi pemeriksaan berhasil ditambahkan.',
      () => {
        setSessions(emptySession)
        setShowSessionForm(false)
      },
    )
  }

  async function uploadMinutes() {
    if (!canUploadMinutes || minutesFiles.length === 0) return
    await runExamAction(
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
    {hasActiveDeadline && <section className="card case-tab-card">
      <header className="case-section-heading"><h2>Tenggat pemeriksaan</h2><span className="deadline-badge" title={dueDate ? `Jatuh tempo ${dueDate}` : undefined}>{deadlineText}</span></header>
      <div className="deadline-track" role="progressbar" aria-label="Progres tenggat pemeriksaan" aria-valuenow={progress} aria-valuemin="0" aria-valuemax="100"><span style={{ width: `${progress}%` }} /></div>
    </section>}

    <section className="card case-tab-card">
      <header className="case-section-heading">
        <h2>Sesi pemeriksaan</h2>
        {canExamine && <Button variant="outline" disabled={busy} onClick={() => setShowSessionForm((value) => !value)}>{showSessionForm ? 'Tutup form' : '+ Tambah sesi'}</Button>}
      </header>
      {!isExamStage && <p className="muted-copy">Sesi pemeriksaan dapat dicatat saat status PEMERIKSAAN.</p>}
      {isExamStage && !canEdit && <p className="muted-copy">Hanya Satgas penanggung jawab yang dapat menambah sesi pemeriksaan.</p>}

      {sessionList.length > 0 ? <div className="table-scroll"><table className="data-table">
        <thead><tr><th>Tanggal</th><th>Peserta diperiksa</th><th>Pemeriksa</th><th>Ringkasan</th></tr></thead>
        <tbody>
          {sessionList.map((session) => <tr key={session.id}>
            <td>{session.date || session.session_date}</td>
            <td>
              {session.participants?.length
                ? session.participants.map((participant) => `${participant.party_name || participant.partyName || '—'} (${EXAM_TYPE_LABELS[participant.exam_type || participant.examType] || participant.exam_type || '—'})${participant.role && participant.role !== (participant.exam_type || participant.examType) ? ` — ${participant.role}` : ''}`).join('; ')
                : (session.party || '—')}
            </td>
            <td>{session.reviewer || session.examiner?.name || '—'}</td>
            <td>{session.summary}</td>
          </tr>)}
        </tbody>
      </table></div> : <p className="muted-copy">Belum ada sesi pemeriksaan yang dicatat.</p>}

      {canExamine && showSessionForm && <form className="case-subform" onSubmit={submitSession}>
        <div className="case-form-grid">
          <Input label="Tanggal *" id="session-date" type="date" max={todayWIB()} value={sessions.date} onChange={(event) => setSessions((current) => ({ ...current, date: event.target.value }))} />
          <Select
            label="Tipe pihak diperiksa *"
            id="session-exam-type"
            value={sessions.examType}
            disabled={sessions.source === 'witness'}
            onChange={(event) => setSessions((current) => ({ ...current, examType: event.target.value, partyId: '' }))}
          >
            {EXAM_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </Select>
          <Select
            label="Sumber peserta *"
            id="session-source"
            value={sessions.source}
            onChange={(event) => {
              const source = event.target.value
              setSessions((current) => ({
                ...current,
                source,
                examType: source === 'witness' ? 'SAKSI' : current.examType,
                partyId: '',
                witnessId: '',
              }))
            }}
          >
            <option value="party">Pihak kasus</option>
            <option value="witness">Saksi tercatat di laporan</option>
          </Select>
          {sessions.source === 'witness' ? <Select
            label="Saksi laporan *"
            id="session-witness"
            value={sessions.witnessId}
            disabled={!witnesses.length}
            onChange={(event) => setSessions((current) => ({ ...current, witnessId: event.target.value }))}
          >
            <option value="">{witnesses.length ? 'Pilih saksi' : 'Belum ada saksi tercatat'}</option>
            {witnesses.map((witness) => <option key={witness.id} value={witness.id}>{witness.name}{witness.involvement ? ` — ${witness.involvement}` : ''}</option>)}
          </Select> : <Select
            label="Pihak kasus *"
            id="session-party"
            value={sessions.partyId}
            disabled={!matchingParties.length}
            onChange={(event) => setSessions((current) => ({ ...current, partyId: event.target.value }))}
          >
            <option value="">{matchingParties.length ? 'Pilih pihak' : `Tidak ada pihak bertipe ${EXAM_TYPE_LABELS[sessions.examType]}`}</option>
            {matchingParties.map((party) => <option key={party.id} value={party.id}>{party.name || 'Tanpa nama'} ({EXAM_TYPE_LABELS[party.partyType || party.party_type] || party.partyType})</option>)}
          </Select>}
          <Input label="Peran deskriptif (opsional)" id="session-role" maxLength={20} value={sessions.role} placeholder="Contoh: Terlapor utama" onChange={(event) => setSessions((current) => ({ ...current, role: event.target.value }))} />
        </div>
        <div style={{ marginTop: 12 }}>
          <Textarea label="Ringkasan *" id="session-summary" value={sessions.summary} onChange={(event) => setSessions((current) => ({ ...current, summary: event.target.value }))} />
        </div>
        {error && <p className="error-text" role="alert">{error}</p>}
        <Button type="submit" disabled={busy} style={{ marginTop: 12 }}>Simpan sesi</Button>
      </form>}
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
