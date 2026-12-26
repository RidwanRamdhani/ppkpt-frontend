import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import CaseProgress from '../../components/ui/CaseProgress'
import DuplicateBadge from '../../components/ui/DuplicateBadge'
import StatusBadge from '../../components/ui/StatusBadge'
import AssignmentLetterCard from './AssignmentLetterCard'
import CaseConclusionTab from './CaseConclusionTab'
import CaseDataTab from './CaseDataTab'
import CaseEvidenceTab from './CaseEvidenceTab'
import CaseExamTab from './CaseExamTab'
import CaseHistoryTab from './CaseHistoryTab'
import CaseReferralTab from './CaseReferralTab'
import CaseReviewTab from './CaseReviewTab'
import CaseVerificationTab from './CaseVerificationTab'
import { useAuth } from '../../hooks/useAuth'
import { getCase } from '../../services/cases'
import { assigneeName } from './assignee'

// Revisi #15/R22: penelaahan dan pemeriksaan menjadi dua tab terpisah.
const tabDefs = [
  { key: 'data', label: 'Data laporan' },
  { key: 'evidence', label: 'Bukti' },
  { key: 'verification', label: 'Verifikasi' },
  { key: 'review', label: 'Penelaahan' },
  { key: 'exam', label: 'Pemeriksaan' },
  { key: 'referrals', label: 'Rujukan layanan' },
  { key: 'conclusion', label: 'Kesimpulan' },
  { key: 'history', label: 'Riwayat' },
]

const EXAM_UNLOCKED_STATUSES = ['PEMERIKSAAN', 'REKOMENDASI', 'KEPUTUSAN', 'PEMANTAUAN', 'SELESAI']

function isAssignedTo(caseAssignee, user) {
  if (!caseAssignee || !user) return false
  const assigneeValues = typeof caseAssignee === 'object'
    ? [caseAssignee.id, caseAssignee.name, caseAssignee.username]
    : [caseAssignee]
  return [user.id, user.name, user.teamName].filter(Boolean).some((value) => assigneeValues.includes(value))
}

export default function CaseDetailPage() {
  const { id } = useParams()
  const { session } = useAuth()
  const [caseData, setCaseData] = useState(null)
  const [activeTab, setActiveTab] = useState('data')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState(null)
  const toastTimer = useRef(null)
  const mounted = useRef(true)
  const refreshing = useRef(false)
  const refreshQueued = useRef(false)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
    }
  }, [])

  useEffect(() => {
    let active = true
    getCase(id)
      .then((result) => {
        if (active) {
          setCaseData(result)
          setError('')
        }
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || 'Detail kasus gagal dimuat.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id])

  useEffect(() => {
    const panel = document.getElementById(`case-tab-panel-${activeTab}`)
    if (panel && panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ block: 'start' })
  }, [activeTab])

  function showToast(message, type = 'success') {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    setToast({ message, type })
    toastTimer.current = window.setTimeout(() => setToast(null), type === 'error' ? 6000 : 3500)
  }

  async function reloadCase() {
    const result = await getCase(id)
    if (!mounted.current) return result
    setCaseData(result)
    setError('')
    return result
  }

  async function refreshInBackground() {
    if (refreshing.current) {
      refreshQueued.current = true
      return
    }
    refreshing.current = true
    try {
      do {
        refreshQueued.current = false
        await reloadCase()
      } while (refreshQueued.current)
    } catch (refreshError) {
      if (mounted.current) setError(refreshError.message || 'Detail kasus gagal dimuat ulang.')
    } finally {
      refreshing.current = false
    }
  }

  const examUnlocked = EXAM_UNLOCKED_STATUSES.includes(caseData?.status)
  const tabs = tabDefs.map((tab) => ({
    ...tab,
    disabled: tab.key === 'exam' && !examUnlocked,
  }))

  useEffect(() => {
    if (caseData && activeTab === 'exam' && !examUnlocked) setActiveTab('review')
  }, [caseData, activeTab, examUnlocked])

  const isOwner = isAssignedTo(caseData?.assignedTo, session?.user)
  const canEdit = Boolean(isOwner && caseData?.status !== 'SELESAI')

  async function runAction(action, successMessage) {
    setSaving(true)
    setToast(null)
    try {
      const result = await action()
      showToast(typeof successMessage === 'function' ? successMessage(result) : successMessage)
      void refreshInBackground()
      return result ?? true
    } catch (actionError) {
      showToast(actionError.message || 'Perubahan gagal disimpan.', 'error')
      return false
    } finally { setSaving(false) }
  }

  function retryLoad() {
    setLoading(true)
    reloadCase()
      .catch((loadError) => setError(loadError.message))
      .finally(() => setLoading(false))
  }

  if (loading) return <p role="status">Memuat detail kasus...</p>
  if (!caseData) return <section className="card case-tab-card"><h1>Detail kasus tidak tersedia</h1><p role="alert">{error}</p><button className="btn btn-outline" type="button" onClick={retryLoad}>Coba lagi</button><Link className="btn btn-outline" to="/satgas/kasus">Kembali ke daftar kasus</Link></section>

  const enabledTabs = tabs.filter((tab) => !tab.disabled)
  const activeIndex = enabledTabs.findIndex((tab) => tab.key === activeTab)
  const selectTab = (key) => {
    if (tabs.find((tab) => tab.key === key)?.disabled) return
    setActiveTab(key)
  }
  const handleTabKeyDown = (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? enabledTabs.length - 1 : (activeIndex + (event.key === 'ArrowRight' ? 1 : -1) + enabledTabs.length) % enabledTabs.length
    setActiveTab(enabledTabs[nextIndex].key)
    window.requestAnimationFrame(() => document.getElementById(`case-tab-${enabledTabs[nextIndex].key}`)?.focus())
  }

  const panels = {
    data: <CaseDataTab caseData={caseData} />,
    evidence: <CaseEvidenceTab caseData={caseData} canEdit={canEdit} onAction={runAction} />,
    verification: <CaseVerificationTab caseData={caseData} canEdit={canEdit} onAction={runAction} />,
    review: <CaseReviewTab caseData={caseData} canEdit={canEdit} onAction={runAction} />,
    exam: <CaseExamTab caseData={caseData} canEdit={canEdit} onAction={runAction} />,
    referrals: <CaseReferralTab caseData={caseData} canEdit={canEdit} onAction={runAction} />,
    conclusion: <CaseConclusionTab caseData={caseData} canEdit={canEdit} onAction={runAction} />,
    history: <CaseHistoryTab caseData={caseData} />,
  }

  return <div className="case-detail-page">
    <header className="case-detail-header">
      <div>
        <Link to="/satgas/kasus" className="case-back-link">‹ Kembali ke daftar kasus</Link>
        <h1>Kasus {caseData.caseNumber}</h1>
        <p>{caseData.violationType} · {caseData.channel} · dilaporkan {caseData.createdAt}</p>
        {caseData.possibleDuplicateOf && <DuplicateBadge caseNumber={caseData.possibleDuplicateOf} style={{ marginTop: 8 }} />}
      </div>
      <div className="case-detail-assignee"><StatusBadge status={caseData.status} /><span>{assigneeName(caseData.assignedTo) || 'Belum ditugaskan'}</span></div>
    </header>

    <CaseProgress progress={caseData.progress} status={caseData.status} />

    <AssignmentLetterCard key={id} caseId={id} caseNumber={caseData.caseNumber} />

    {error && <div role="alert" className="case-alert case-alert-error">{error}<button type="button" onClick={retryLoad}>Coba lagi</button></div>}
    {!isOwner && <div className="case-alert case-alert-info">{caseData.assignedTo ? `Kasus ini ditangani ${assigneeName(caseData.assignedTo) || 'anggota Satgas lain'}. Anda dapat melihat detail, tetapi tidak mengubahnya.` : 'Kasus ini belum ditugaskan. Admin akan menetapkan penanggung jawab.'}</div>}
    {isOwner && caseData.status === 'SELESAI' && <div className="case-alert case-alert-info">Kasus selesai dan hanya dapat dibaca.</div>}

    <div className="case-tabs-scroll">
      <div className="case-tabs" role="tablist" aria-label="Bagian detail kasus">
        {tabs.map(({ key, label, disabled }) => <button key={key} id={`case-tab-${key}`} type="button" role="tab" aria-selected={activeTab === key} aria-controls={`case-tab-panel-${key}`} aria-disabled={disabled || undefined} disabled={disabled} title={disabled ? 'Terkunci sampai penelaahan selesai' : undefined} tabIndex={activeTab === key ? 0 : -1} onClick={() => selectTab(key)} onKeyDown={handleTabKeyDown}>{label}</button>)}
      </div>
    </div>
    {!examUnlocked && <div className="case-alert case-alert-info" role="note">
      {caseData.status === 'PENELAAHAN'
        ? "Tahap pemeriksaan terkunci. Simpan hasil penelaahan dan klik 'Lanjut ke pemeriksaan' untuk membukanya."
        : 'Tahap pemeriksaan terkunci sampai penelaahan selesai.'}
    </div>}
    {saving && <p className="case-saving-label" role="status">Menyimpan perubahan...</p>}
    {tabs.map(({ key }) => <div key={key} id={`case-tab-panel-${key}`} role="tabpanel" aria-labelledby={`case-tab-${key}`} hidden={activeTab !== key}>
      {panels[key]}
    </div>)}

    {toast && <div className="toast-layer"><div role={toast.type === 'error' ? 'alert' : 'status'} className={`case-alert case-alert-${toast.type === 'error' ? 'error' : 'success'}`}>{toast.message}</div></div>}
  </div>
}
