import { useEffect, useState } from 'react'
import Button from '../../components/ui/Button'
import Checkbox from '../../components/ui/Checkbox'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import { CASE_LEVEL_FOLLOWUP_IDS } from '../../constants/options'
import { closeCase, saveConclusion, saveDelivery, submitConclusion } from '../../services/cases'
import { getFollowups } from '../../services/master'
import AnalysisWizard from './AnalysisWizard'

// Revisi R24: kesimpulan tingkat kasus hanya memuat R05–R08 (korban/saksi/
// kebijakan). R04 dan R01–R03 adalah followup per terlapor di AnalysisWizard.
const CASE_LEVEL_FOLLOWUP_SET = new Set(CASE_LEVEL_FOLLOWUP_IDS)
const RESULT_LABELS = { TERBUKTI: 'Terbukti', TIDAK_TERBUKTI: 'Tidak terbukti' }

function followupIdOf(item) {
  return item.followupId || item.followup_id || ''
}

function caseFollowupIdsOf(recommendations) {
  return recommendations.map(followupIdOf).filter((id) => CASE_LEVEL_FOLLOWUP_SET.has(id))
}

export default function CaseConclusionTab({ caseData, canEdit, onAction }) {
  const storedResult = caseData.conclusion?.result || ''
  const initialRecommendations = caseData.conclusion?.recommendations || []
  const [basis, setBasis] = useState(caseData.conclusion?.basis || '')
  const [followupIds, setFollowupIds] = useState(caseFollowupIdsOf(initialRecommendations))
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
  const canWriteConclusion = canEdit && !isSubmitted && !decisionRecorded && !isClosed
  const analysisComplete = Boolean(analysisStatus?.complete)
  // R26: hasil kesimpulan diturunkan dari agregat analisis per terlapor.
  // Saat masih dapat diedit pakai hasil turunan terkini; setelah diajukan
  // pakai hasil yang tersimpan sebagai catatan resmi.
  const derivedResult = analysisComplete ? (analysisStatus?.result || '') : ''
  const result = readOnly ? (storedResult || derivedResult) : derivedResult
  const resultLabel = RESULT_LABELS[result] || result

  useEffect(() => {
    const recommendations = caseData.conclusion?.recommendations || []
    setBasis(caseData.conclusion?.basis || '')
    setFollowupIds(caseFollowupIdsOf(recommendations))
    setLegacyRecommendations(recommendations.filter((item) => !followupIdOf(item)))
    setAnalysisStatus(null)
    setDelivery({ date: '', recipient: '', method: '', nameRestored: Boolean(caseData.delivery?.nameRestored) })
    setError('')
  }, [caseData.id])

  useEffect(() => {
    let active = true
    if (!result) {
      setFollowups([])
      return undefined
    }
    getFollowups(result)
      .then((items) => {
        if (!active) return
        const caseFollowups = (items || []).filter((item) => CASE_LEVEL_FOLLOWUP_SET.has(item.id))
        setFollowups(caseFollowups)
        const validIds = new Set(caseFollowups.map((item) => item.id))
        setFollowupIds((current) => current.filter((id) => validIds.has(id)))
      })
      .catch(() => { if (active) setFollowups([]) })
    return () => { active = false }
  }, [result])

  function toggleFollowup(id, checked) {
    setFollowupIds((current) => checked ? [...new Set([...current, id])] : current.filter((item) => item !== id))
  }

  function validateConclusion() {
    if (!analysisComplete || !result) {
      setError('Lengkapi analisis untuk semua terlapor terlebih dahulu.')
      return false
    }
    if (!basis.trim()) {
      setError('Isi dasar pertimbangan Satgas.')
      return false
    }
    // R24: hanya kesimpulan TERBUKTI yang wajib memiliki rekomendasi tingkat
    // kasus (R05–R08). TIDAK_TERBUKTI cukup rekomendasi pemulihan per terlapor.
    if (result === 'TERBUKTI' && followupIds.length + legacyRecommendations.length === 0) {
      setError('Pilih minimal satu tindak lanjut tingkat kasus.')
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

  // R26: hasil kesimpulan tidak dikirim klien; backend menurunkannya dari
  // agregat analisis per terlapor.
  function conclusionPayload() {
    return {
      basis,
      recommendations: recommendationPayload(),
    }
  }

  async function run(key, action, message) {
    setBusy(key)
    try {
      return await onAction(action, message)
    } finally { setBusy('') }
  }

  async function saveDraft() {
    if (!validateConclusion()) return
    await run('draft', () => saveConclusion(caseData.id, conclusionPayload()), 'Draf kesimpulan berhasil disimpan.')
  }

  async function submit() {
    if (!validateConclusion()) return
    await run('submit', async () => {
      await saveConclusion(caseData.id, conclusionPayload())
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
  const analysisIncomplete = canWriteConclusion && analysisStatus && !analysisStatus.complete
  const analysisLoading = canWriteConclusion && !analysisStatus
  const conclusionDisabled = Boolean(busy) || !analysisComplete || !result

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
        <div>
          <p style={{ margin: '0 0 6px', fontWeight: 600 }}>Hasil kesimpulan</p>
          {result
            ? <p style={{ margin: 0 }}><strong>{resultLabel}</strong></p>
            : <p className="muted-copy" style={{ margin: 0 }} role="status">
              {analysisLoading ? 'Memuat hasil analisis per terlapor...' : 'Terisi otomatis setelah analisis semua terlapor lengkap.'}
            </p>}
          <p className="muted-copy" style={{ margin: '4px 0 0' }}>
            Otomatis dari analisis per terlapor: ada terlapor terbukti → Terbukti; selain itu → Tidak terbukti.
          </p>
        </div>
      </div>

      <div style={{ marginTop: 16 }}>
        <h3 style={{ fontSize: 15 }}>Tindak lanjut tingkat kasus yang direkomendasikan {result === 'TERBUKTI' ? '*' : ''}</h3>
        {!result && <p className="muted-copy">Tindak lanjut tingkat kasus dimuat setelah hasil kesimpulan dapat ditentukan dari analisis per terlapor.</p>}
        {result === 'TIDAK_TERBUKTI' && <p className="muted-copy">Hasil tidak terbukti tidak memiliki tindak lanjut tingkat kasus. Pemulihan terlapor (R01–R03) dicatat pada analisis per terlapor.</p>}
        {result === 'TERBUKTI' && <>
          <p className="muted-copy" style={{ marginBottom: 8 }}>Untuk korban, saksi, dan kebijakan (R05–R08). Sanksi administratif (R04) dicatat pada analisis per terlapor.</p>
          {followups.length === 0 && <p className="muted-copy">Tidak ada pilihan tindak lanjut untuk hasil ini.</p>}
          {followups.map((followup) => <div key={followup.id} style={{ marginBottom: 4 }}>
            <Checkbox
              id={`conclusion-followup-${followup.id}`}
              label={`${followup.label || followup.id}${followup.clause?.locator ? ` (Pasal ${followup.clause.locator})` : ''}`}
              checked={followupIds.includes(followup.id)}
              disabled={readOnly}
              onChange={(event) => toggleFollowup(followup.id, event.target.checked)}
            />
          </div>)}
        </>}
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

      <div style={{ marginTop: 16 }}><Textarea label="Dasar pertimbangan Satgas untuk kesimpulan kasus *" id="conclusion-basis" value={basis} disabled={readOnly} placeholder="Ringkas proses penelaahan dan pemeriksaan, lalu jelaskan alasan paket rekomendasi tingkat kasus (R05–R08) — tidak perlu mengulang pertimbangan per terlapor." onChange={(event) => setBasis(event.target.value)} /></div>
      {error && <p className="error-text" role="alert">{error}</p>}
      {canWriteConclusion && <div className="case-action-row"><Button variant="outline" disabled={conclusionDisabled} onClick={saveDraft}>{busy === 'draft' ? 'Menyimpan...' : 'Simpan draf'}</Button><Button disabled={conclusionDisabled} onClick={submit}>{busy === 'submit' ? 'Memproses...' : 'Ajukan ke pejabat'}</Button>{(!analysisComplete || !result) && <span className="muted-copy">Lengkapi analisis semua terlapor terlebih dahulu.</span>}</div>}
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
