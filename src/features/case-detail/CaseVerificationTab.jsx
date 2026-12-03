import { useState } from 'react'
import Button from '../../components/ui/Button'
import Checkbox from '../../components/ui/Checkbox'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import { saveVerification } from '../../services/cases'

const checklist = [
  'Identitas pelapor dan korban sudah jelas',
  'Uraian kejadian cukup rinci (waktu, tempat, pelaku)',
  'Bukti awal memadai',
  'Kejadian termasuk kewenangan Satgas PPKPT',
  'Jenis kekerasan sudah sesuai',
]

// Verifikasi bukan tahap bertenggat pada Model 1, jadi badge menampilkan
// status verifikasi dan tidak memakai countdown.
function verificationBadge(caseData) {
  if (caseData.status === 'DILAPORKAN') {
    return caseData.verification?.result
      ? { label: 'Perlu verifikasi ulang', tone: 'pending' }
      : { label: 'Belum diverifikasi', tone: 'pending' }
  }
  if (caseData.status === 'PERLU_DILENGKAPI') {
    return { label: 'Menunggu kelengkapan pelapor', tone: 'waiting' }
  }
  return { label: 'Sudah diverifikasi', tone: 'done' }
}

export default function CaseVerificationTab({ caseData, canEdit, onAction }) {
  const saved = caseData.verification || {}
  const [checks, setChecks] = useState(saved.checks || [])
  const [result, setResult] = useState(saved.result || '')
  const [note, setNote] = useState(saved.note || '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const canVerify = canEdit && caseData.status === 'DILAPORKAN'
  const badge = verificationBadge(caseData)

  async function submit() {
    setError('')
    if (!result) { setError('Pilih hasil verifikasi.'); return }
    if (result === 'LENGKAP' && checks.length !== checklist.length) { setError('Centang semua butir sebelum memilih lengkap.'); return }
    if (result === 'PERLU_DILENGKAPI' && !note.trim()) { setError('Tambahkan catatan yang akan ditampilkan kepada pelapor.'); return }
    setBusy(true)
    try {
      await onAction(() => saveVerification(caseData.id, { checks, result, note }), 'Verifikasi berhasil disimpan.')
    } finally { setBusy(false) }
  }

  return <section className="card case-tab-card">
    <header className="case-section-heading"><h2>Verifikasi laporan</h2><span className={`verification-badge verification-badge--${badge.tone}`}>{badge.label}</span></header>
    <div className="verification-checks">{checklist.map((item) => <Checkbox key={item} label={item} checked={checks.includes(item)} disabled={!canEdit} onChange={(event) => setChecks((current) => event.target.checked ? [...current, item] : current.filter((entry) => entry !== item))} />)}</div>
    <div className="case-form-grid" style={{ marginTop: 16 }}>
      <Select label="Hasil verifikasi *" id="verification-result" value={result} disabled={!canVerify} onChange={(event) => setResult(event.target.value)}><option value="">Pilih hasil</option><option value="LENGKAP">Lengkap, lanjut ke penelaahan</option><option value="PERLU_DILENGKAPI">Perlu dilengkapi</option></Select>
    </div>
    <div style={{ marginTop: 16 }}><Textarea label="Catatan untuk pelapor (ditampilkan di Cek Status)" id="verification-note" value={note} disabled={!canVerify} placeholder="Contoh: mohon lampirkan bukti tambahan" onChange={(event) => setNote(event.target.value)} /></div>
    {error && <p className="error-text" role="alert">{error}</p>}
    {!canVerify && <p className="muted-copy" style={{ marginTop: 12 }}>{caseData.status === 'DILAPORKAN' ? 'Hanya Satgas penanggung jawab yang dapat mengubah verifikasi.' : 'Verifikasi sudah dicatat dan hanya dapat dibaca.'}</p>}
    <Button disabled={!canVerify || busy} style={{ marginTop: 16 }} onClick={submit}>{busy ? 'Menyimpan...' : 'Simpan verifikasi'}</Button>
  </section>
}
