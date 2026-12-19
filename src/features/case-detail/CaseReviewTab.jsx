import { useEffect, useState } from 'react'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import { REVIEW_RESULTS, REVIEW_RESULT_LABELS } from '../../constants/options'
import { closeReview, continueReview, saveReview } from '../../services/cases'
import { useDeadlineCountdown } from '../../utils/deadline'

export default function CaseReviewTab({ caseData, canEdit, onAction }) {
  const [result, setResult] = useState(caseData.review?.result || '')
  const [notes, setNotes] = useState(caseData.review?.initialEvidenceNote || caseData.review?.summary || '')
  const [saved, setSaved] = useState({
    result: caseData.review?.result || '',
    hasNote: Boolean(caseData.review?.hasNote ?? caseData.review?.summary),
  })
  const [closeReason, setCloseReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setResult(caseData.review?.result || '')
    setNotes(caseData.review?.initialEvidenceNote || caseData.review?.summary || '')
    setSaved({
      result: caseData.review?.result || '',
      hasNote: Boolean(caseData.review?.hasNote ?? caseData.review?.summary),
    })
    setCloseReason('')
    setError('')
  }, [caseData.id])

  const status = caseData.status
  const isReviewStage = status === 'PENELAAHAN'
  const canReview = canEdit && isReviewStage

  const dueAt = caseData.review_due_at || (isReviewStage ? caseData.deadline?.due_at : null)
  const hasActiveDeadline = Boolean(dueAt && isReviewStage)
  const { daysLeft, label: deadlineText, dueDate } = useDeadlineCountdown(hasActiveDeadline ? dueAt : null)
  const maxDays = 7
  const progress = daysLeft == null ? 0 : Math.min(100, Math.max(0, ((maxDays - daysLeft) / maxDays) * 100))

  async function runReviewAction(action, successMessage, onSuccess) {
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

  async function saveNotes() {
    if (!result) {
      setError('Pilih hasil penelaahan terlebih dahulu.')
      return
    }
    if (!notes.trim() && !caseData.review?.victimIdentified && !caseData.review?.witnessIdentified) {
      setError('Isi catatan penelaahan minimal satu kolom.')
      return
    }
    setError('')
    await runReviewAction(
      () => saveReview(caseData.id, {
        result,
        victim_identified: caseData.review?.victimIdentified || '',
        witness_identified: caseData.review?.witnessIdentified || '',
        initial_evidence_note: notes,
      }),
      'Hasil penelaahan berhasil disimpan.',
      () => setSaved({ result, hasNote: Boolean(notes.trim() || caseData.review?.victimIdentified || caseData.review?.witnessIdentified) }),
    )
  }

  async function continueToExam() {
    setError('')
    await runReviewAction(
      () => continueReview(caseData.id),
      'Kasus dilanjutkan ke tahap pemeriksaan.',
    )
  }

  async function closeFromReview() {
    setError('')
    if (!closeReason.trim()) {
      setError('Alasan tidak melanjutkan kasus wajib diisi.')
      return
    }
    await runReviewAction(
      () => closeReview(caseData.id, { reason: closeReason }),
      'Kasus ditutup dari tahap penelaahan.',
    )
  }

  const canContinue = result === 'DILANJUTKAN' && saved.result === 'DILANJUTKAN' && saved.hasNote
  const resultLabel = saved.result ? (caseData.review?.resultLabel || REVIEW_RESULT_LABELS[saved.result] || saved.result) : ''

  return <div className="case-tab-stack">
    {hasActiveDeadline && <section className="card case-tab-card">
      <header className="case-section-heading"><h2>Tenggat penelaahan</h2><span className="deadline-badge" title={dueDate ? `Jatuh tempo ${dueDate}` : undefined}>{deadlineText}</span></header>
      <div className="deadline-track" role="progressbar" aria-label="Progres tenggat penelaahan" aria-valuenow={progress} aria-valuemin="0" aria-valuemax="100"><span style={{ width: `${progress}%` }} /></div>
    </section>}

    <section className="card case-tab-card">
      <h2>Penelaahan</h2>
      {!isReviewStage && saved.result && <div className="notice-box" role="status">
        Hasil penelaahan: <strong>{resultLabel}</strong>. Tahap penelaahan bersifat hanya-baca setelah kasus dilanjutkan.
      </div>}
      <Select
        label="Hasil penelaahan *"
        id="review-result"
        value={result}
        disabled={!canReview || busy}
        onChange={(event) => setResult(event.target.value)}
      >
        <option value="">Pilih hasil penelaahan</option>
        {REVIEW_RESULTS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
      </Select>
      <div style={{ marginTop: 14 }}>
        <Textarea
          label="Catatan penelaahan *"
          id="review-notes"
          value={notes}
          disabled={!canReview || busy}
          placeholder="Catat hasil penelaahan: korban/saksi teridentifikasi dan bukti awal"
          onChange={(event) => setNotes(event.target.value)}
        />
      </div>
      {error && <p className="error-text" role="alert">{error}</p>}
      {canReview && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 12 }}>
        <Button variant="outline" disabled={busy} onClick={saveNotes}>{busy ? 'Memproses...' : 'Simpan penelaahan'}</Button>
        <Button disabled={!canContinue || busy} onClick={continueToExam}>Lanjut ke pemeriksaan</Button>
        {!canContinue && <span className="muted-copy">Simpan hasil penelaahan dengan pilihan DILANJUTKAN sebelum melanjutkan.</span>}
      </div>}
      {isReviewStage && !canEdit && <p className="muted-copy" style={{ marginTop: 12 }}>Hanya Satgas penanggung jawab yang dapat mengubah penelaahan.</p>}
      {!isReviewStage && <p className="muted-copy" style={{ marginTop: 12 }}>Catatan penelaahan hanya dapat diubah saat kasus berada pada tahap Penelaahan.</p>}
    </section>

    {canReview && <section className="card case-tab-card">
      <h2>Tutup kasus</h2>
      <p className="muted-copy">Pilih hasil penelaahan <strong>Ditutup (tidak dilanjutkan)</strong>, lalu isi alasan penutupan. Tindakan ini menyelesaikan kasus.</p>
      <div style={{ marginTop: 14 }}>
        <Input
          label="Alasan tidak melanjutkan *"
          id="review-close-reason"
          value={closeReason}
          disabled={busy}
          placeholder="Contoh: Bukan ranah PPKPT"
          onChange={(event) => setCloseReason(event.target.value)}
        />
      </div>
      <div className="case-action-row">
        <Button variant="outline" disabled={busy || result !== 'DITUTUP' || !closeReason.trim()} onClick={closeFromReview}>Tutup kasus</Button>
        {result !== 'DITUTUP' && <span className="muted-copy">Pilih hasil penelaahan DITUTUP untuk menutup kasus dari tahap ini.</span>}
      </div>
    </section>}
  </div>
}
