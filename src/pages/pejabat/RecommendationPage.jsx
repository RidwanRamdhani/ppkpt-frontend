import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import AnalysisSummary from '../../features/case-detail/AnalysisSummary'
import { downloadEvidence, getDecisionView, recordDecision } from '../../services/cases'

function formatSize(bytes) {
  if (!bytes) return '—'
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

function recommendationText(item) {
  if (item.label) return item.description ? `${item.label} — ${item.description}` : item.label
  const legacy = [item.categoryLabel || item.category, item.severityLabel || item.severity].filter(Boolean).join(' · ')
  return [legacy, item.description].filter(Boolean).join(' — ') || `Rekomendasi #${item.id}`
}

export default function RecommendationPage() {
  const { id } = useParams()
  const [record, setRecord] = useState(null)
  const [outcome, setOutcome] = useState('')
  const [date, setDate] = useState('')
  const [sanctionDetail, setSanctionDetail] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState(null)
  const [preview, setPreview] = useState(null)
  const toastTimer = useRef(null)

  useEffect(() => () => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
  }, [])

  function showToast(message, type = 'success') {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    setToast({ message, type })
    toastTimer.current = window.setTimeout(() => setToast(null), type === 'error' ? 6000 : 3500)
  }

  useEffect(() => {
    let active = true
    getDecisionView(id).then((result) => {
      if (!active) return
      setRecord(result)
      setOutcome(result.decision?.outcome || (result.conclusion.result === 'TIDAK_TERBUKTI' ? 'Tidak terbukti' : 'Terbukti dengan sanksi'))
      setDate(result.decision?.date || '')
      setSanctionDetail(result.decision?.sanctionDetail || '')
      setError('')
    }).catch((loadError) => {
      if (active) setError(loadError.message || 'Rekomendasi kasus gagal dimuat.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id])

  async function refresh() {
    const result = await getDecisionView(id)
    setRecord(result)
    return result
  }

  async function downloadFile(evidence) {
    setError('')
    try {
      const blob = await downloadEvidence(id, evidence.id)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = evidence.originalName
      link.click()
      URL.revokeObjectURL(url)
    } catch (downloadError) {
      setError(downloadError.message || 'Lampiran gagal diunduh.')
    }
  }

  async function previewEvidence(evidence) {
    setError('')
    try {
      const blob = await downloadEvidence(id, evidence.id)
      const url = URL.createObjectURL(blob)
      setPreview((current) => {
        if (current?.url) URL.revokeObjectURL(current.url)
        return { url, name: evidence.originalName, mimeType: blob.type || evidence.mimeType }
      })
    } catch (previewError) {
      setError(previewError.message || 'Lampiran gagal dibuka.')
    }
  }

  function closePreview() {
    if (preview?.url) URL.revokeObjectURL(preview.url)
    setPreview(null)
  }

  async function saveDecision(event) {
    event.preventDefault()
    setToast(null)
    if (!outcome || !date || (outcome !== 'Tidak terbukti' && !sanctionDetail.trim())) {
      const message = outcome === 'Tidak terbukti' ? 'Pilih keputusan dan tanggal keputusan.' : 'Pilih keputusan, tanggal, dan rincian sanksi.'
      showToast(message, 'error')
      return
    }
    setSaving(true)
    try {
      await recordDecision(id, { outcome, date, sanctionDetail })
      const refreshed = await refresh()
      showToast(refreshed ? 'Keputusan berhasil disimpan.' : 'Keputusan berhasil disimpan.')
    } catch (saveError) {
      showToast(saveError.message || 'Keputusan gagal disimpan.', 'error')
    } finally { setSaving(false) }
  }

  if (loading) return <p role="status">Memuat rekomendasi kasus...</p>
  if (!record) return <section className="card official-detail-card"><h1>Rekomendasi tidak tersedia</h1><p role="alert">{error}</p><Link className="btn btn-outline" to="/pejabat/kasus">Kembali ke daftar kasus</Link></section>

  const decisionSaved = Boolean(record.decision)
  const conclusionLabel = record.conclusion.result === 'TERBUKTI' ? 'Terbukti' : 'Tidak terbukti'
  const recommendations = record.conclusion.recommendations || []
  const canDecide = record.status === 'REKOMENDASI' && !decisionSaved

  return <div className="official-page">
    <Link className="case-back-link" to="/pejabat/kasus">‹ Kembali ke daftar kasus</Link>
    <header className="official-page-header"><h1>Rekomendasi Kasus {record.caseNumber}</h1></header>
    {error && <div role="alert" className="case-alert case-alert-error">{error}<button type="button" onClick={() => { setLoading(true); refresh().catch((loadError) => setError(loadError.message)).finally(() => setLoading(false)) }}>Coba lagi</button></div>}

    <section className="card official-summary-grid">
      <div><small>JENIS KEKERASAN</small><span>{record.violationType}</span></div>
      <div><small>KANAL</small><span>{record.channel}</span></div>
      <div><small>TANGGAL LAPOR</small><span>{record.reportedAt}</span></div>
      <div><small>DIAJUKAN</small><span>{record.conclusion.submittedAt}</span></div>
      <div><small>PENANGGUNG JAWAB</small><span>{record.assignedTo || 'Belum ada'}</span></div>
    </section>

    <section className="card official-summary-grid">
      <div><small>KESIMPULAN</small><span className="official-tag">{conclusionLabel}</span></div>
      <div><small>REKOMENDASI</small><strong>{recommendations.length} tindak lanjut</strong></div>
      {decisionSaved && <div><small>KEPUTUSAN</small><strong>{record.decision.outcome}</strong></div>}
    </section>

    {record.review && <section className="card official-detail-card">
      <h2>Hasil penelaahan</h2>
      <p className="official-summary-grid" style={{ marginBottom: 8 }}><strong>{record.review.resultLabel || record.review.result || '—'}</strong></p>
      {record.review.note && <p className="official-basis">{record.review.note}</p>}
    </section>}

    <section className="card official-detail-card">
      <h2>Rekomendasi dan tindak lanjut</h2>
      {recommendations.length === 0 ? <p className="official-muted">Belum ada rekomendasi.</p> : <ul className="official-basis">{recommendations.map((item, index) => <li key={item.id || item.followupId || index}>{recommendationText(item)}</li>)}</ul>}
    </section>

    <section className="card official-detail-card">
      <AnalysisSummary analyses={record.analyses || []} title="Analisis per terlapor" />
    </section>

    <section className="card official-detail-card">
      <h2>Dasar pertimbangan Satgas untuk kesimpulan kasus</h2>
      <p className="official-basis">{record.conclusion.basis}</p>
      <small className="official-muted">Disusun oleh Satgas penanggung jawab.</small>
    </section>

    <section className="card official-detail-card">
      <h2>Lampiran dari Satgas</h2>
      {record.attachments.length === 0 ? <p className="official-muted">Belum ada lampiran keputusan yang tersedia.</p> : <div className="evidence-list">{record.attachments.map((file) => <div className="evidence-row" key={file.id}><div><strong>{file.originalName}</strong><small>{file.mimeType || file.category} · {formatSize(file.sizeBytes)} · diunggah {file.uploadedBy} {file.uploadedAt && `pada ${file.uploadedAt}`}</small></div><div className="evidence-actions"><Button variant="outline" onClick={() => previewEvidence(file)}>Lihat</Button><Button variant="outline" onClick={() => downloadFile(file)}>Unduh</Button></div></div>)}</div>}
      <p className="official-muted" style={{ marginTop: 12 }}>Akses dan unduhan lampiran tercatat di audit log.</p>
    </section>

    <section className="card official-detail-card">
      <h2>{decisionSaved ? 'Keputusan Pejabat' : 'Tetapkan keputusan'}</h2>
      {decisionSaved ? <div className="notice-box">
        <p>Keputusan <strong>{record.decision.outcome}</strong> tercatat pada {record.decision.date} oleh {record.decision.officer}.</p>
        {record.decision.sanctionDetail && <p>Rincian sanksi: {record.decision.sanctionDetail}</p>}
        <p className="official-muted">Ringkasan kasus dan rekomendasi tetap dapat dibaca (hanya-baca) setelah keputusan ditetapkan.</p>
      </div> : canDecide ? <form onSubmit={saveDecision}>
        <div className="case-form-grid"><Select label="Keputusan *" id="decision-outcome" value={outcome} onChange={(event) => setOutcome(event.target.value)}><option value="">Pilih keputusan</option>{record.conclusion.result === 'TIDAK_TERBUKTI' ? <option value="Tidak terbukti">Tidak terbukti</option> : <><option value="Terbukti dengan sanksi">Terbukti dengan sanksi</option><option value="Tidak terbukti">Tidak terbukti</option></>}</Select><Input label="Tanggal keputusan *" id="decision-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></div>
        {outcome !== 'Tidak terbukti' && <>
          <Textarea label="Rincian sanksi *" id="sanction-detail" value={sanctionDetail} placeholder="Tuliskan sanksi yang ditetapkan; dapat disesuaikan dari usulan Satgas" onChange={(event) => setSanctionDetail(event.target.value)} style={{ marginTop: 14 }} />
          <p className="official-muted" style={{ marginTop: 8 }}>Rincian sanksi dapat disesuaikan dari usulan Satgas, termasuk menyetujui sebagian.</p>
        </>}
        <Button type="submit" disabled={saving} style={{ marginTop: 16 }}>{saving ? 'Menyimpan...' : 'Tetapkan Keputusan'}</Button>
      </form> : <p className="official-muted">Keputusan hanya dapat ditetapkan saat kasus berada pada tahap REKOMENDASI.</p>}
    </section>
    {preview && <div className="case-modal-backdrop" role="presentation" onClick={closePreview}><section role="dialog" aria-modal="true" aria-labelledby="official-evidence-title" className="card case-preview-modal" onClick={(event) => event.stopPropagation()}><h2 id="official-evidence-title">{preview.name}</h2>{preview.mimeType?.startsWith('image/') ? <img src={preview.url} alt={preview.name} style={{ display: 'block', maxWidth: '100%', maxHeight: '65vh', margin: '0 auto' }} /> : preview.mimeType === 'application/pdf' ? <iframe title={`Pratinjau ${preview.name}`} src={preview.url} style={{ width: '100%', height: '60vh', border: '1px solid var(--border)', borderRadius: 8 }} /> : <p className="official-muted">Format berkas ini tidak mendukung pratinjau. Silakan unduh berkas.</p>}<Button variant="outline" style={{ marginTop: 16 }} onClick={closePreview}>Tutup</Button></section></div>}
    {toast && <div className="toast-layer"><div role={toast.type === 'error' ? 'alert' : 'status'} className={`case-alert case-alert-${toast.type === 'error' ? 'error' : 'success'}`}>{toast.message}</div></div>}
  </div>
}
