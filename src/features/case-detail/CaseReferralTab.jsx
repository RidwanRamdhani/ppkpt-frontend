import { useEffect, useState } from 'react'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import { addReferral, saveCaseCondition } from '../../services/cases'
import { todayWIB } from '../../utils/deadline'

const initialReferral = { service: '', organization: '', date: '', note: '' }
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
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setCondition(caseData.caseCondition || 'TIDAK_DARURAT')
    setReferral(initialReferral)
    setError('')
  }, [caseData.id])

  // Data pemantauan pemulihan lama tetap ditampilkan read-only (#19/R17).
  const recoveryHistory = (caseData.recoveries || []).slice().sort((left, right) =>
    (right.recorded_at || '').localeCompare(left.recorded_at || '') ||
    (Number(right.id) || 0) - (Number(left.id) || 0),
  )

  async function runReferralAction(action, successMessage, onSuccess) {
    if (busy) return false
    setBusy(true)
    try {
      const saved = await onAction(action, successMessage)
      if (saved) {
        onSuccess?.()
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
    if (referral.date > todayWIB()) {
      setError('Tanggal rujukan tidak boleh di masa depan.')
      return
    }
    await runReferralAction(
      () => addReferral(caseData.id, referral),
      'Rujukan layanan berhasil ditambahkan.',
      () => setReferral(initialReferral),
    )
  }

  return <div className="case-tab-stack">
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
      {canEdit && <form className="case-subform" onSubmit={submitReferral}><h3>Tambah rujukan</h3><div className="case-form-grid"><Select label="Jenis layanan *" id="referral-service" value={referral.service} disabled={busy} onChange={(event) => setReferral((current) => ({ ...current, service: event.target.value }))}><option value="">Pilih jenis</option>{['Psikologis', 'Hukum', 'Medis', 'Perlindungan'].map((service) => <option key={service}>{service}</option>)}</Select><Input label="Lembaga tujuan *" id="referral-organization" placeholder="Contoh: Unit Konseling Kampus" value={referral.organization} disabled={busy} onChange={(event) => setReferral((current) => ({ ...current, organization: event.target.value }))} /><Input label="Tanggal rujukan *" id="referral-date" type="date" max={todayWIB()} value={referral.date} disabled={busy} onChange={(event) => setReferral((current) => ({ ...current, date: event.target.value }))} /></div><div style={{ marginTop: 14 }}><Textarea label="Catatan" id="referral-note" value={referral.note} disabled={busy} onChange={(event) => setReferral((current) => ({ ...current, note: event.target.value }))} /></div>{error && <p className="error-text" role="alert">{error}</p>}<Button type="submit" disabled={busy} style={{ marginTop: 12 }}>Simpan rujukan</Button></form>}
    </section>

    {recoveryHistory.length > 0 && <section className="card case-tab-card">
      <h2>Riwayat pemantauan pemulihan (data lama)</h2>
      <p className="muted-copy">Pencatatan pemantauan pemulihan telah dinonaktifkan. Data lama tetap ditampilkan hanya-baca.</p>
      <div className="table-scroll"><table className="data-table"><thead><tr><th>Tanggal</th><th>Jenis</th><th>Catatan</th><th>Dicatat oleh</th></tr></thead><tbody>{recoveryHistory.map((item) => <tr key={item.id}><td>{item.recorded_at}</td><td>{item.typeLabel || recoveryTypeLabel(item.type)}</td><td>{item.note || '—'}</td><td>{item.recorder || recorderName(item.created_by)}</td></tr>)}</tbody></table></div>
    </section>}
  </div>
}
