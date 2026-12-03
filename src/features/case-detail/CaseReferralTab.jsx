import { useState } from 'react'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import { addReferral, saveCaseCondition, saveRecovery } from '../../services/cases'

const initialReferral = { service: '', organization: '', date: '', note: '' }
const recoveryTypes = ['Pemantauan', 'Evaluasi', 'Pencegahan']
const recoveryLabels = { PEMANTAUAN: 'Pemantauan', EVALUASI: 'Evaluasi', PENCEGAHAN: 'Pencegahan' }

function recoveryTypeLabel(type) {
  return recoveryLabels[type] || type || '—'
}

function recorderName(createdBy) {
  if (!createdBy) return '—'
  if (typeof createdBy === 'string') return createdBy
  return createdBy.name || '—'
}

export default function CaseReferralTab({ caseData, canEdit, onAction }) {
  const [condition, setCondition] = useState(caseData.caseCondition || 'TIDAK_DARURAT')
  const [referral, setReferral] = useState(initialReferral)
  const [recovery, setRecovery] = useState({
    status: recoveryTypes.includes(caseData.recovery?.status) ? caseData.recovery.status : 'Pemantauan',
    note: caseData.recovery?.note || '',
    date: caseData.recovery?.date || '',
  })
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const recoveryHistory = (caseData.recoveries?.length
    ? caseData.recoveries
    : caseData.recovery?.date
      ? [{ id: 'latest', type: caseData.recovery.status, note: caseData.recovery.note, recorded_at: caseData.recovery.date }]
      : []
  ).slice().sort((left, right) =>
    (right.recorded_at || '').localeCompare(left.recorded_at || '') ||
    (Number(right.id) || 0) - (Number(left.id) || 0),
  )

  async function runReferralAction(action, successMessage, onSuccess) {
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

  async function submitCondition() {
    await runReferralAction(
      () => saveCaseCondition(caseData.id, { caseCondition: condition }),
      'Kondisi kasus berhasil disimpan.',
    )
  }

  async function submitReferral(event) {
    event.preventDefault()
    setError('')
    if (!referral.service || !referral.organization.trim() || !referral.date) {
      setError('Jenis layanan, lembaga tujuan, dan tanggal rujukan wajib diisi.')
      return
    }
    await runReferralAction(
      () => addReferral(caseData.id, referral),
      'Rujukan layanan berhasil ditambahkan.',
      () => setReferral(initialReferral),
    )
  }

  async function submitRecovery() {
    setError('')
    if (!recovery.date || !recovery.note.trim()) {
      setError('Tanggal dan catatan pemantauan wajib diisi.')
      return
    }
    await runReferralAction(
      () => saveRecovery(caseData.id, recovery),
      'Pemantauan pemulihan berhasil disimpan.',
      () => setRecovery((current) => ({ ...current, note: '', date: '' })),
    )
  }

  return <div className="case-tab-stack">
    {actionError && <div role="alert" className="case-alert case-alert-error">{actionError}</div>}
    {notice && <div role="status" className="case-alert case-alert-success">{notice}</div>}

    <section className="card case-tab-card">
      <h2>Kondisi dan kebutuhan layanan</h2>
      <div className="case-form-grid">
        <Select label="Kondisi kasus" id="case-condition" value={condition} disabled={!canEdit || busy} onChange={(event) => setCondition(event.target.value)}><option value="TIDAK_DARURAT">Tidak darurat</option><option value="DARURAT">Darurat</option></Select>
        <div className="case-align-end">{canEdit && <Button variant="outline" disabled={busy} onClick={submitCondition}>Simpan kondisi</Button>}</div>
      </div>
      <p className="muted-copy" style={{ marginTop: 12 }}>{condition === 'DARURAT' ? 'Prioritaskan rujukan yang aman dan sesuai kebutuhan korban.' : 'Rujukan dapat diberikan sesuai kebutuhan dan persetujuan korban.'}</p>
    </section>

    <section className="card case-tab-card">
      <h2>Rujukan layanan untuk korban</h2>
      {caseData.referrals?.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Layanan</th><th>Lembaga tujuan</th><th>Status</th><th>Tanggal rujuk</th><th>Catatan</th></tr></thead><tbody>{caseData.referrals.map((item) => <tr key={item.id}><td>{item.service}</td><td>{item.organization}</td><td>{item.status}</td><td>{item.createdAt}</td><td>{item.note || '—'}</td></tr>)}</tbody></table></div> : <p className="muted-copy">Belum ada rujukan layanan.</p>}
      {canEdit && <form className="case-subform" onSubmit={submitReferral}><h3>Tambah rujukan</h3><div className="case-form-grid"><Select label="Jenis layanan *" id="referral-service" value={referral.service} disabled={busy} onChange={(event) => setReferral((current) => ({ ...current, service: event.target.value }))}><option value="">Pilih jenis</option>{['Psikologis', 'Hukum', 'Medis', 'Perlindungan'].map((service) => <option key={service}>{service}</option>)}</Select><Input label="Lembaga tujuan *" id="referral-organization" placeholder="Contoh: Unit Konseling Kampus" value={referral.organization} disabled={busy} onChange={(event) => setReferral((current) => ({ ...current, organization: event.target.value }))} /><Input label="Tanggal rujukan *" id="referral-date" type="date" value={referral.date} disabled={busy} onChange={(event) => setReferral((current) => ({ ...current, date: event.target.value }))} /></div><div style={{ marginTop: 14 }}><Textarea label="Catatan" id="referral-note" value={referral.note} disabled={busy} onChange={(event) => setReferral((current) => ({ ...current, note: event.target.value }))} /></div>{error && <p className="error-text" role="alert">{error}</p>}<Button type="submit" disabled={busy} style={{ marginTop: 12 }}>Simpan rujukan</Button></form>}
    </section>

    <section className="card case-tab-card">
      <h2>Pemantauan pemulihan</h2>
      <div className="case-form-grid"><Select label="Jenis pemantauan" id="recovery-status" value={recovery.status} disabled={!canEdit || busy} onChange={(event) => setRecovery((current) => ({ ...current, status: event.target.value }))}>{recoveryTypes.map((type) => <option key={type}>{type}</option>)}</Select><Input label="Tanggal pemantauan *" id="recovery-date" type="date" value={recovery.date} disabled={!canEdit || busy} onChange={(event) => setRecovery((current) => ({ ...current, date: event.target.value }))} /><Textarea label="Catatan pemulihan *" id="recovery-note" value={recovery.note || ''} disabled={!canEdit || busy} onChange={(event) => setRecovery((current) => ({ ...current, note: event.target.value }))} /></div>
      {canEdit && <Button variant="outline" disabled={busy} style={{ marginTop: 14 }} onClick={submitRecovery}>Simpan pemantauan</Button>}
      {error && <p className="error-text" role="alert">{error}</p>}

      <h3 style={{ marginTop: 20 }}>Riwayat pemantauan</h3>
      {recoveryHistory.length
        ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Tanggal</th><th>Jenis</th><th>Catatan</th><th>Dicatat oleh</th></tr></thead><tbody>{recoveryHistory.map((item) => <tr key={item.id}><td>{item.recorded_at}</td><td>{recoveryTypeLabel(item.type)}</td><td>{item.note || '—'}</td><td>{recorderName(item.created_by)}</td></tr>)}</tbody></table></div>
        : <p className="muted-copy">Belum ada catatan pemantauan pemulihan.</p>}
    </section>
  </div>
}
