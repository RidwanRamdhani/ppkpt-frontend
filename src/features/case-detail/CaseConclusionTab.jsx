import { useEffect, useState } from 'react'
import Button from '../../components/ui/Button'
import Checkbox from '../../components/ui/Checkbox'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import { closeCase, saveConclusion, saveDelivery, submitConclusion } from '../../services/cases'
import { getFollowups } from '../../services/master'
import AnalysisWizard from './AnalysisWizard'

function followupIdOf(item) {
  return item.followupId || item.followup_id || ''
}

export default function CaseConclusionTab({ caseData, canEdit, onAction }) {
  const initialRecommendations = caseData.conclusion?.recommendations || []
  const [conclusion, setConclusion] = useState({
    result: caseData.conclusion?.result || '',
    basis: caseData.conclusion?.basis || '',
  })
  const [followupIds, setFollowupIds] = useState(initialRecommendations.map(followupIdOf).filter(Boolean))
  const [legacyRecommendations, setLegacyRecommendations] = useState(initialRecommendations.filter((item) => !followupIdOf(item)))
  const [followups, setFollowups] = useState([])
  const [analysisStatus, setAnalysisStatus] = useState(null)
  const [delivery, setDelivery] = useState({
    date: '',
    recipient: '',
    method: '',
    nameRestored: Boolean(caseData.delivery?.nameRestored),
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const decisionRecorded = ['KEPUTUSAN', 'PEMANTAUAN'].includes(caseData.status)
  const isClosed = caseData.status === 'SELESAI'
  const isSubmitted = Boolean(caseData.conclusion?.submitted)
  const readOnly = !canEdit || isSubmitted || decisionRecorded || isClosed

  useEffect(() => {
    const recommendations = caseData.conclusion?.recommendations || []
    setConclusion({
      result: caseData.conclusion?.result || '',
      basis: caseData.conclusion?.basis || '',
    })
    setFollowupIds(recommendations.map(followupIdOf).filter(Boolean))
    setLegacyRecommendations(recommendations.filter((item) => !followupIdOf(item)))
    setAnalysisStatus(null)
    setDelivery({ date: '', recipient: '', method: '', nameRestored: Boolean(caseData.delivery?.nameRestored) })
    setError('')
  }, [caseData.id])

  useEffect(() => {
    let active = true
    if (!conclusion.result) {
      setFollowups([])
      return undefined
    }
    getFollowups(conclusion.result)
      .then((items) => {
        if (!active) return
        setFollowups(items || [])
        const validIds = new Set((items || []).map((item) => item.id))
        setFollowupIds((current) => current.filter((id) => validIds.has(id)))
      })
      .catch(() => { if (active) setFollowups([]) })
    return () => { active = false }
  }, [conclusion.result])

  function updateConclusion(field, value) {
    setConclusion((current) => ({ ...current, [field]: value }))
    if (field === 'result') setFollowupIds([])
  }

  function toggleFollowup(id, checked) {
    setFollowupIds((current) => checked ? [...new Set([...current, id])] : current.filter((item) => item !== id))
  }

  function validateConclusion() {
    if (!conclusion.result || !conclusion.basis.trim()) {
      setError('Pilih kesimpulan dan isi dasar pertimbangannya.')
      return false
    }
    if (followupIds.length + legacyRecommendations.length === 0) {
      setError('Pilih minimal satu rekomendasi/tindak lanjut.')
      return false
    }
    if (canEdit && !isSubmitted && !decisionRecorded && !isClosed && !analysisStatus?.complete) {
      setError('Lengkapi analisis untuk semua terlapor terlebih dahulu.')
      return false
    }
    setError('')
    return true
  }

  function recommendationPayload() {
    return [
      ...followupIds.map((id) => ({ followup_id: id })),
      ...legacyRecommendations.map((item) => ({
        category: item.categoryCode || item.category || '',
        severity: item.severityCode || item.severity || '',
        description: item.description || '',
      })),
    ]
  }

  async function run(key, action, message) {
    setBusy(key)
    try {
      return await onAction(action, message)
    } finally { setBusy('') }
  }

  async function saveDraft() {
    if (!validateConclusion()) return
    await run('draft', () => saveConclusion(caseData.id, {
      result: conclusion.result,
      basis: conclusion.basis,
      recommendations: recommendationPayload(),
    }), 'Draf kesimpulan berhasil disimpan.')
  }

  async function submit() {
    if (!validateConclusion()) return
    await run('submit', async () => {
      const payload = {
        result: conclusion.result,
        basis: conclusion.basis,
        recommendations: recommendationPayload(),
      }
      await saveConclusion(caseData.id, payload)
      await submitConclusion(caseData.id)
    }, 'Rekomendasi berhasil diajukan ke pejabat.')
  }

  async function recordDelivery(event) {
    event.preventDefault()
    setError('')
    if (!delivery.date || !delivery.recipient.trim() || !delivery.method) {
      setError('Lengkapi tanggal, penerima, dan cara penyampaian.')
      return
    }
    await run('delivery', () => saveDelivery(caseData.id, delivery), 'Penyampaian hasil keputusan berhasil dicatat.')
  }

  const showDelivery = decisionRecorded || isClosed
  const analysisIncomplete = canEdit && !isSubmitted && !decisionRecorded && !isClosed && analysisStatus && !analysisStatus.complete
  const analysisLoading = canEdit && !isSubmitted && !decisionRecorded && !isClosed && !analysisStatus

  return <div className="case-tab-stack">
    <AnalysisWizard caseData={caseData} canEdit={canEdit} onAction={onAction} onCompletenessChange={setAnalysisStatus} />

    <section className="card case-tab-card">
      <h2>Kesimpulan dan rekomendasi</h2>
      {isSubmitted && !decisionRecorded && !isClosed && <div className="notice-box" role="status">Rekomendasi telah diajukan ke pejabat dan menunggu keputusan.</div>}
      {decisionRecorded && <div className="notice-box">Keputusan telah tercatat. Catat penyampaian hasil kepada pihak terkait, lalu tutup kasus bila prasyarat terpenuhi.</div>}
      {isClosed && <div className="notice-box">Kasus sudah ditutup dan hanya dapat dibaca.</div>}
      {analysisIncomplete && <div className="notice-box" role="status">
        Analisis per terlapor belum lengkap ({analysisStatus.analyzedCount}/{analysisStatus.totalTerlapor}).
        Selesaikan analisis semua terlapor di bagian atas sebelum menyimpan kesimpulan.
      </div>}
      {analysisLoading && <p className="muted-copy" role="status">Memeriksa kelengkapan analisis per terlapor...</p>}
      <div className="case-form-grid">
        <Select label="Kesimpulan *" id="conclusion-result" value={conclusion.result} disabled={readOnly} onChange={(event) => updateConclusion('result', event.target.value)}><option value="">Pilih kesimpulan</option><option value="TERBUKTI">Terbukti</option><option value="TIDAK_TERBUKTI">Tidak terbukti</option></Select>
      </div>

      <div style={{ marginTop: 16 }}>
        <h3 style={{ fontSize: 15 }}>Tindak lanjut yang direkomendasikan *</h3>
        {!conclusion.result && <p className="muted-copy">Pilih kesimpulan terlebih dahulu untuk memuat pilihan tindak lanjut dari master.</p>}
        {conclusion.result && followups.length === 0 && <p className="muted-copy">Tidak ada pilihan tindak lanjut untuk hasil ini.</p>}
        {followups.map((followup) => <div key={followup.id} style={{ marginBottom: 4 }}>
          <Checkbox
            id={`conclusion-followup-${followup.id}`}
            label={`${followup.label || followup.id}${followup.clause?.locator ? ` (Pasal ${followup.clause.locator})` : ''}`}
            checked={followupIds.includes(followup.id)}
            disabled={readOnly}
            onChange={(event) => toggleFollowup(followup.id, event.target.checked)}
          />
        </div>)}
        {legacyRecommendations.length > 0 && <div className="notice-box" style={{ marginTop: 12 }}>
          <strong>Rekomendasi bentuk lama (tetap tersimpan):</strong>
          <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
            {legacyRecommendations.map((item) => <li key={item.id || `${item.categoryCode}-${item.severityCode}`}>
              {[item.categoryLabel || item.category, item.severityLabel || item.severity].filter(Boolean).join(' · ') || 'Rekomendasi'}
              {item.description ? ` — ${item.description}` : ''}
            </li>)}
          </ul>
        </div>}
      </div>

      <div style={{ marginTop: 16 }}><Textarea label="Dasar pertimbangan Satgas *" id="conclusion-basis" value={conclusion.basis} disabled={readOnly} placeholder="Jelaskan hasil penelaahan, sesi pemeriksaan, kesesuaian bukti, dan alasan rekomendasi" onChange={(event) => updateConclusion('basis', event.target.value)} /></div>
      {error && <p className="error-text" role="alert">{error}</p>}
      {canEdit && !isSubmitted && !decisionRecorded && !isClosed && <div className="case-action-row"><Button variant="outline" disabled={Boolean(busy) || !analysisStatus?.complete} onClick={saveDraft}>{busy === 'draft' ? 'Menyimpan...' : 'Simpan draf'}</Button><Button disabled={Boolean(busy) || !analysisStatus?.complete} onClick={submit}>{busy === 'submit' ? 'Memproses...' : 'Ajukan ke pejabat'}</Button>{!analysisStatus?.complete && <span className="muted-copy">Lengkapi analisis semua terlapor terlebih dahulu.</span>}</div>}
    </section>

    {showDelivery && <section className="card case-tab-card">
      <h2>Penyampaian hasil keputusan</h2>
      {caseData.delivery && <p className="muted-copy">Penyampaian terakhir: kepada {caseData.delivery.recipient} pada {caseData.delivery.date} melalui {caseData.delivery.method}{caseData.delivery.nameRestored ? ' (pemulihan nama baik)' : ''}.</p>}
      {canEdit && !isClosed && <form onSubmit={recordDelivery} style={{ marginTop: 12 }}>
        <div className="case-form-grid">
          <Input label="Tanggal penyampaian *" id="delivery-date" type="date" value={delivery.date} onChange={(event) => setDelivery((current) => ({ ...current, date: event.target.value }))} />
          <Input label="Penerima *" id="delivery-recipient" value={delivery.recipient} onChange={(event) => setDelivery((current) => ({ ...current, recipient: event.target.value }))} />
          <Select label="Cara penyampaian *" id="delivery-method" value={delivery.method} onChange={(event) => setDelivery((current) => ({ ...current, method: event.target.value }))}><option value="">Pilih cara</option><option>Pertemuan langsung</option><option>Email resmi</option><option>Surat resmi</option></Select>
        </div>
        <div style={{ marginTop: 10 }}>
          <Checkbox
            id="delivery-name-restored"
            label="Pemulihan nama baik disampaikan (wajib untuk kasus tidak terbukti)"
            checked={delivery.nameRestored}
            onChange={(event) => setDelivery((current) => ({ ...current, nameRestored: event.target.checked }))}
          />
        </div>
        <Button type="submit" variant="outline" disabled={Boolean(busy)} style={{ marginTop: 14 }}>{busy === 'delivery' ? 'Menyimpan...' : 'Catat penyampaian'}</Button>
      </form>}
      {decisionRecorded && canEdit && !isClosed && <div className="case-action-row"><Button variant="outline" disabled={Boolean(busy) || caseData.can_close === false} onClick={() => run('close', () => closeCase(caseData.id), 'Kasus berhasil ditutup.')}>{busy === 'close' ? 'Memproses...' : 'Tutup kasus'}</Button>{caseData.can_close === false && <span className="muted-copy">Prasyarat penutupan belum terpenuhi (penyampaian hasil / pemulihan nama baik).</span>}</div>}
    </section>}
  </div>
}
