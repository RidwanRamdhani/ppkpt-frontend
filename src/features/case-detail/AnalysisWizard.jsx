import { useEffect, useMemo, useState } from 'react'
import Button from '../../components/ui/Button'
import Checkbox from '../../components/ui/Checkbox'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Stepper from '../../components/ui/Stepper'
import Textarea from '../../components/ui/Textarea'
import { ACTOR_ROLE_BY_CATEGORY, TERLAPOR_FOLLOWUP_IDS_BY_OUTCOME } from '../../constants/options'
import AnalysisSummary, { AnalysisReadOnlyCard } from './AnalysisSummary'
import { getAnalyses, saveAnalysis } from '../../services/cases'
import { getEthicsViolations, getFactors, getFollowups, getSanctions, getViolations } from '../../services/master'

const STEPS = ['Terlapor', 'Jalur & unsur', 'Dasar hukum', 'Faktor', 'Rekomendasi & sanksi', 'Pertimbangan terlapor']
// R04 "Sanksi administratif" (PM 55/2024 Pasal 67(3)a) adalah payung dari
// rincian sanksi S001–S035 (Pasal 74–77). Keduanya disatukan di langkah 5:
// picker sanksi muncul inline saat R04 dicentang (lihat DECISIONS.md R23).
// R24: R01–R04 adalah followup per terlapor; R05–R08 dipilih di kesimpulan.
const SANCTION_FOLLOWUP_ID = 'R04'
const LEVEL_LABELS = { RINGAN: 'Ringan', SEDANG: 'Sedang', BERAT: 'Berat' }
const LEVEL_ORDER = { RINGAN: 1, SEDANG: 2, BERAT: 3 }
const ACTOR_ROLE_GROUPS = [
  { value: 'MAHASISWA', label: 'Mahasiswa' },
  { value: 'DOSEN_NON_ASN', label: 'Dosen non-ASN' },
  { value: 'TENDIK_NON_ASN', label: 'Tenaga kependidikan non-ASN' },
  { value: 'MITRA', label: 'Mitra' },
  { value: 'PEMIMPIN_NON_ASN', label: 'Pemimpin perguruan tinggi non-ASN' },
]
const ACTOR_ROLE_LABELS = Object.fromEntries(ACTOR_ROLE_GROUPS.map((item) => [item.value, item.label]))
// Faktor & sanksi tambahan teks bebas di luar master regulasi.
const MAX_CUSTOM_FACTORS_PER_KIND = 5
const MAX_CUSTOM_SANCTIONS = 5

const emptyForm = {
  outcome: '',
  track: 'PPKPT',
  violationIds: [],
  ethicsViolationIds: [],
  sanctionIds: [],
  deliberationNote: '',
  masterVersionId: '',
  factors: {},
  customFactors: [],
  customSanctions: [],
  followupIds: [],
}

function formFromAnalysis(analysis) {
  if (!analysis) return { ...emptyForm, factors: {}, followupIds: [], sanctionIds: [], customFactors: [], customSanctions: [] }
  const sanctionIds = analysis.sanctionIds?.length
    ? analysis.sanctionIds
    : (analysis.sanctions?.length ? analysis.sanctions.map((item) => item.id) : (analysis.sanctionId ? [analysis.sanctionId] : []))
  // R24: buang followup tingkat kasus (R05–R08) dan followup yang tidak cocok
  // outcome dari data lama; analisis per terlapor hanya menyimpan R04 (terbukti)
  // atau R01–R03 (tidak terbukti).
  const allowedFollowupIds = TERLAPOR_FOLLOWUP_IDS_BY_OUTCOME[analysis.outcome] || []
  let followupIds = (analysis.followupIds || []).filter((id) => allowedFollowupIds.includes(id))
  // R04 wajib untuk terlapor terbukti; sinkronkan data lama agar picker tampil.
  if (analysis.outcome === 'TERBUKTI' && !followupIds.includes(SANCTION_FOLLOWUP_ID)) {
    followupIds = [...followupIds, SANCTION_FOLLOWUP_ID]
  }
  // R25: unsur pelanggaran bisa lebih dari satu; data lama hanya punya field tunggal.
  const violationIds = analysis.violationIds?.length
    ? analysis.violationIds
    : (analysis.violationId ? [analysis.violationId] : [])
  const ethicsViolationIds = analysis.ethicsViolationIds?.length
    ? analysis.ethicsViolationIds
    : (analysis.ethicsViolationId ? [analysis.ethicsViolationId] : [])
  return {
    outcome: analysis.outcome || '',
    track: analysis.track || 'PPKPT',
    violationIds,
    ethicsViolationIds,
    sanctionIds,
    deliberationNote: analysis.deliberationNote || '',
    masterVersionId: analysis.masterVersionId || '',
    factors: Object.fromEntries((analysis.factors || []).map((factor) => [factor.id || factor.factorId, factor.evidenceNote || ''])),
    customFactors: (analysis.customFactors || []).map((factor) => ({
      kind: factor.kind || 'MITIGATING',
      label: factor.label || '',
      evidenceNote: factor.evidenceNote || '',
    })),
    customSanctions: (analysis.customSanctions || []).map((sanction) => ({
      label: sanction.label || '',
      severity: sanction.severity || '',
    })),
    followupIds,
  }
}

function partyIdOf(item) {
  return String(item?.party_id ?? item?.partyId ?? item?.id ?? '')
}

export default function AnalysisWizard({ caseData, canEdit, onAction, onCompletenessChange }) {
  const isExamStage = caseData.status === 'PEMERIKSAAN'
  const editable = Boolean(canEdit && isExamStage)
  const [loading, setLoading] = useState(true)
  const [analyses, setAnalyses] = useState([])
  const [terlapor, setTerlapor] = useState([])
  const [complete, setComplete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [step, setStep] = useState(1)
  const [stepError, setStepError] = useState('')
  const [partyId, setPartyId] = useState('')
  const [form, setForm] = useState({ ...emptyForm })
  const [sanctionLevel, setSanctionLevel] = useState('')
  const [editing, setEditing] = useState(false)

  const [violations, setViolations] = useState([])
  const [ethicsViolations, setEthicsViolations] = useState([])
  const [factorsCatalog, setFactorsCatalog] = useState([])
  const [followupsCatalog, setFollowupsCatalog] = useState([])
  const [sanctionsCatalog, setSanctionsCatalog] = useState([])

  const selectedTerlapor = useMemo(
    () => terlapor.find((item) => partyIdOf(item) === String(partyId)) || null,
    [terlapor, partyId],
  )
  const partyCategory = selectedTerlapor?.category || ''
  const actorRole = ACTOR_ROLE_BY_CATEGORY[partyCategory] || ''
  const currentAnalysis = analyses.find((item) => String(item.partyId) === String(partyId)) || null
  // Analisis tersimpan dibuka baca-saja sampai Satgas menekan "Ubah analisis".
  const viewOnly = Boolean(currentAnalysis) && !editing
  const currentAnalysisView = currentAnalysis ? {
    ...currentAnalysis,
    partyName: currentAnalysis.partyName || selectedTerlapor?.name || '',
    partyCategory: currentAnalysis.partyCategory || selectedTerlapor?.category || '',
  } : null

  // R26: hasil kesimpulan diturunkan dari agregat analisis per terlapor
  // (ada minimal satu TERBUKTI → TERBUKTI; selain itu TIDAK_TERBUKTI).
  const notifyCompleteness = (result) => {
    const parties = result.terlapor || []
    const list = result.analyses || []
    const analyzedCount = result.analyzed_count ?? parties.filter((party) => list.some((analysis) => String(analysis.partyId) === partyIdOf(party))).length
    const totalTerlapor = result.total_terlapor ?? parties.length
    onCompletenessChange?.({
      complete: result.complete ?? (analyzedCount === totalTerlapor),
      analyzedCount,
      totalTerlapor,
      result: list.some((analysis) => analysis.outcome === 'TERBUKTI') ? 'TERBUKTI' : 'TIDAK_TERBUKTI',
    })
  }

  const loadAnalyses = async () => {
    const result = await getAnalyses(caseData.id)
    setAnalyses(result.analyses || [])
    setTerlapor(result.terlapor || [])
    setComplete(Boolean(result.complete))
    notifyCompleteness(result)
    return result
  }

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    Promise.all([getViolations(), getEthicsViolations(), getFactors()])
      .then(([violationList, ethicsList, factorList]) => {
        if (!active) return
        setViolations(violationList || [])
        setEthicsViolations(ethicsList || [])
        setFactorsCatalog(factorList || [])
      })
      .catch((loadError) => { if (active) setError(loadError.message || 'Katalog master gagal dimuat.') })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    getAnalyses(caseData.id)
      .then((result) => {
        if (!active) return
        const list = result.analyses || []
        const parties = result.terlapor || []
        setAnalyses(list)
        setTerlapor(parties)
        setComplete(Boolean(result.complete))
        notifyCompleteness(result)
        if (parties.length > 0) {
          const nextParty = parties.find((party) => !list.some((item) => String(item.partyId) === partyIdOf(party))) || parties[0]
          const nextId = partyIdOf(nextParty)
          setPartyId(nextId)
          const existing = list.find((item) => String(item.partyId) === nextId)
          setForm(formFromAnalysis(existing))
          setSanctionLevel(existing?.sanction?.level || existing?.sanctions?.[0]?.level || '')
          setEditing(!existing)
        }
      })
      .catch((loadError) => {
        if (!active) return
        // Satgas non-PJ boleh membaca analisis dari detail kasus (GET analyses
        // khusus PJ), jadi pakai proyeksi detail sebagai fallback read-only.
        if (loadError?.status === 401 || loadError?.status === 403) {
          const list = (caseData.analyses || []).map((item) => ({ ...item, partyId: String(item.partyId ?? item.party_id ?? ''), outcome: item.outcome || '', followupIds: item.followupIds || item.followup_ids || [], factors: item.factors || [] }))
          const parties = (caseData.parties || [])
            .filter((party) => party.partyType === 'TERLAPOR' || party.party_type === 'TERLAPOR')
            .map((party) => ({
              party_id: party.id,
              name: party.name || '',
              category: party.category || '',
              analyzed: list.some((analysis) => String(analysis.partyId) === String(party.id)),
            }))
          setAnalyses(list)
          setTerlapor(parties)
          const analyzedCount = parties.filter((party) => list.some((analysis) => String(analysis.partyId) === String(party.id))).length
          notifyCompleteness({
            terlapor: parties,
            analyses: list,
            analyzed_count: analyzedCount,
            total_terlapor: parties.length,
            complete: analyzedCount === parties.length,
          })
          setError('')
          return
        }
        setError(loadError.message || 'Analisis kasus gagal dimuat.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [caseData.id])

  useEffect(() => {
    let active = true
    if (!form.outcome) {
      setFollowupsCatalog([])
      return undefined
    }
    getFollowups(form.outcome)
      .then((items) => { if (active) setFollowupsCatalog(items || []) })
      .catch(() => { if (active) setFollowupsCatalog([]) })
    return () => { active = false }
  }, [form.outcome])

  useEffect(() => {
    if (!editable) return undefined
    let active = true
    // Tampilkan semua alternatif sanksi per jalur; pengelompokan actor_role
    // dilakukan di UI dan Satgas yang memilih. Kategori terlapor hanya
    // petunjuk/highlight (boleh kosong).
    getSanctions({ track: form.track })
      .then((items) => { if (active) setSanctionsCatalog(items || []) })
      .catch(() => { if (active) setSanctionsCatalog([]) })
    return () => { active = false }
  }, [editable, form.track])

  function selectParty(nextId) {
    setPartyId(nextId)
    const existing = analyses.find((item) => String(item.partyId) === String(nextId))
    setForm(formFromAnalysis(existing))
    setSanctionLevel(existing?.sanction?.level || existing?.sanctions?.[0]?.level || '')
    setEditing(!existing)
    setStep(1)
    setStepError('')
    setError('')
  }

  function startEdit() {
    if (!currentAnalysis) return
    setForm(formFromAnalysis(currentAnalysis))
    setSanctionLevel(currentAnalysis.sanction?.level || currentAnalysis.sanctions?.[0]?.level || '')
    setEditing(true)
    setStep(1)
    setStepError('')
    setError('')
  }

  function cancelEdit() {
    if (!currentAnalysis) return
    const dirty = JSON.stringify(form) !== JSON.stringify(formFromAnalysis(currentAnalysis))
    if (dirty && !window.confirm('Batalkan perubahan analisis? Perubahan yang belum disimpan akan hilang.')) return
    setForm(formFromAnalysis(currentAnalysis))
    setSanctionLevel(currentAnalysis.sanction?.level || currentAnalysis.sanctions?.[0]?.level || '')
    setEditing(false)
    setStep(1)
    setStepError('')
    setError('')
  }

  function updateForm(patch) {
    setForm((current) => ({ ...current, ...patch }))
  }

  function toggleFactor(factorId, checked) {
    setForm((current) => {
      const next = { ...current.factors }
      if (checked) next[factorId] = next[factorId] || ''
      else delete next[factorId]
      return { ...current, factors: next }
    })
  }

  function addCustomFactor(kind) {
    setForm((current) => ({ ...current, customFactors: [...current.customFactors, { kind, label: '', evidenceNote: '' }] }))
  }

  function updateCustomFactor(index, field, value) {
    setForm((current) => ({
      ...current,
      customFactors: current.customFactors.map((factor, factorIndex) => (factorIndex === index ? { ...factor, [field]: value } : factor)),
    }))
  }

  function removeCustomFactor(index) {
    setForm((current) => ({ ...current, customFactors: current.customFactors.filter((_, factorIndex) => factorIndex !== index) }))
  }

  function addCustomSanction() {
    setForm((current) => {
      const next = { ...current, customSanctions: [...current.customSanctions, { label: '', severity: '' }] }
      // Sanksi tambahan juga sanksi terpilih → R04 otomatis tercentang.
      if (current.outcome === 'TERBUKTI' && !current.followupIds.includes(SANCTION_FOLLOWUP_ID)) {
        next.followupIds = [...current.followupIds, SANCTION_FOLLOWUP_ID]
      }
      return next
    })
  }

  function updateCustomSanction(index, field, value) {
    setForm((current) => ({
      ...current,
      customSanctions: current.customSanctions.map((sanction, sanctionIndex) => (sanctionIndex === index ? { ...sanction, [field]: value } : sanction)),
    }))
  }

  function removeCustomSanction(index) {
    setForm((current) => ({ ...current, customSanctions: current.customSanctions.filter((_, sanctionIndex) => sanctionIndex !== index) }))
  }

  function toggleViolation(field, id, checked) {
    setForm((current) => ({
      ...current,
      [field]: checked
        ? [...new Set([...current[field], id])]
        : current[field].filter((item) => item !== id),
      masterVersionId: '',
    }))
  }

  function updateSanctionIds(nextSanctionIds) {
    setForm((current) => {
      const next = { ...current, sanctionIds: nextSanctionIds }
      // Pilih sanksi → R04 otomatis tercentang.
      if (current.outcome === 'TERBUKTI' && nextSanctionIds.length > 0 && !current.followupIds.includes(SANCTION_FOLLOWUP_ID)) {
        next.followupIds = [...current.followupIds, SANCTION_FOLLOWUP_ID]
      }
      return next
    })
  }

  function toggleFollowup(id, checked) {
    // Uncheck R04 saat ada sanksi terpilih → konfirmasi lalu kosongkan sanksi.
    if (id === SANCTION_FOLLOWUP_ID && !checked && (form.sanctionIds.length > 0 || form.customSanctions.length > 0)) {
      if (!window.confirm('Menghapus rekomendasi "Sanksi administratif" akan mengosongkan sanksi yang dipilih. Lanjutkan?')) return
      setForm((current) => ({
        ...current,
        followupIds: current.followupIds.filter((item) => item !== id),
        sanctionIds: [],
        customSanctions: [],
      }))
      return
    }
    setForm((current) => ({
      ...current,
      followupIds: checked
        ? [...new Set([...current.followupIds, id])]
        : current.followupIds.filter((item) => item !== id),
    }))
  }

  function currentLegalBases() {
    if (form.track === 'KODE_ETIK') {
      return form.ethicsViolationIds.map((id) => {
        const item = ethicsViolations.find((entry) => entry.id === id)
        if (!item) return null
        return {
          id: item.id,
          label: item.label,
          clause: item.clause || { locator: item.clause_locator, summary: item.clause_summary },
          regulationTitle: item.regulation_title || item.regulation_id || '',
          regulationNumber: item.regulation_number || '',
          versionId: item.version_id || item.versionId || '',
          reviewStatus: item.review_status || item.reviewStatus || '',
        }
      }).filter(Boolean)
    }
    return form.violationIds.map((id) => {
      const item = violations.find((entry) => entry.id === id)
      if (!item) return null
      return {
        id: item.id,
        label: item.label,
        clause: item.clause || { locator: item.clause_locator, summary: item.clause_summary || item.description },
        regulationTitle: item.regulation_title || item.regulation_id || item.regulation || '',
        regulationNumber: item.regulation_number || item.number || '',
        versionId: item.version_id || item.versionId || '',
        reviewStatus: item.review_status || item.reviewStatus || '',
      }
    }).filter(Boolean)
  }

  function validateStep(number) {
    if (number === 1 && !partyId) return 'Pilih terlapor yang akan dianalisis.'
    if (number === 2) {
      if (!form.outcome) return 'Pilih hasil analisis (terbukti/tidak terbukti).'
      if (form.track === 'PPKPT' && form.violationIds.length === 0) return 'Pilih minimal satu unsur pelanggaran PPKPT.'
      if (form.track === 'KODE_ETIK' && form.ethicsViolationIds.length === 0) return 'Pilih minimal satu unsur pelanggaran Kode Etik.'
    }
    if (number === 4) {
      const labels = []
      for (const factor of form.customFactors) {
        const label = factor.label.trim()
        if (!label) return 'Lengkapi nama faktor tambahan atau hapus baris yang kosong.'
        const key = `${factor.kind}:${label}`
        if (labels.includes(key)) return 'Faktor tambahan tidak boleh duplikat.'
        labels.push(key)
      }
      if (['MITIGATING', 'AGGRAVATING'].some((kind) => form.customFactors.filter((factor) => factor.kind === kind).length > MAX_CUSTOM_FACTORS_PER_KIND)) {
        return `Maksimal ${MAX_CUSTOM_FACTORS_PER_KIND} faktor tambahan per jenis.`
      }
    }
    if (number === 5) {
      if (form.outcome === 'TERBUKTI') {
        if (!form.followupIds.includes(SANCTION_FOLLOWUP_ID)) {
          return 'Centang rekomendasi "Sanksi administratif" untuk terlapor yang terbukti.'
        }
        if (form.sanctionIds.length === 0 && form.customSanctions.length === 0) return 'Pilih minimal satu sanksi.'
        if (form.customSanctions.length > MAX_CUSTOM_SANCTIONS) return `Maksimal ${MAX_CUSTOM_SANCTIONS} sanksi tambahan.`
        const labels = []
        for (const sanction of form.customSanctions) {
          const label = sanction.label.trim()
          if (!label) return 'Lengkapi nama sanksi tambahan atau hapus baris yang kosong.'
          if (labels.includes(label)) return 'Sanksi tambahan tidak boleh duplikat.'
          labels.push(label)
        }
      } else if (form.followupIds.length === 0) {
        return 'Pilih minimal satu rekomendasi Satgas.'
      }
    }
    return ''
  }

  function goNext() {
    const message = validateStep(step)
    if (message) {
      setStepError(message)
      return
    }
    setStepError('')
    setStep((current) => Math.min(STEPS.length, current + 1))
  }

  function goBack() {
    setStepError('')
    setStep((current) => Math.max(1, current - 1))
  }

  async function submitAnalysis() {
    for (let index = 1; index <= STEPS.length; index += 1) {
      const message = validateStep(index)
      if (message) {
        setStep(index)
        setStepError(message)
        return
      }
    }
    setStepError('')
    setError('')
    const legalBases = currentLegalBases()
    const payload = {
      party_id: Number(partyId),
      outcome: form.outcome,
      track: form.track,
      violation_ids: form.track === 'PPKPT' ? form.violationIds : [],
      ethics_violation_ids: form.track === 'KODE_ETIK' ? form.ethicsViolationIds : [],
      sanction_ids: form.outcome === 'TIDAK_TERBUKTI' ? [] : form.sanctionIds,
      deliberation_note: form.deliberationNote,
      master_version_id: legalBases[0]?.versionId || form.masterVersionId || '',
      factors: Object.entries(form.factors).map(([factor_id, evidence_note]) => ({ factor_id, evidence_note })),
      custom_factors: form.customFactors.map((factor) => ({
        kind: factor.kind,
        label: factor.label.trim(),
        evidence_note: factor.evidenceNote.trim(),
      })),
      custom_sanctions: form.outcome === 'TIDAK_TERBUKTI' ? [] : form.customSanctions.map((sanction) => ({
        label: sanction.label.trim(),
        severity: sanction.severity || '',
      })),
      followup_ids: form.followupIds,
    }
    setBusy(true)
    try {
      const ok = await onAction(() => saveAnalysis(caseData.id, payload), 'Analisis per terlapor berhasil disimpan.')
      if (ok) {
        const result = await loadAnalyses()
        const nextParty = (result?.terlapor || []).find((party) => !(result?.analyses || []).some((item) => String(item.partyId) === partyIdOf(party)))
        if (nextParty) {
          setPartyId(partyIdOf(nextParty))
          setForm(formFromAnalysis(null))
          setSanctionLevel('')
          setEditing(true)
          setStep(1)
          setStepError('')
        } else {
          // Semua terlapor sudah dianalisis: tampilkan hasil tersimpan baca-saja.
          setEditing(false)
        }
      }
    } catch (submitError) {
      setError(submitError.message || 'Analisis gagal disimpan.')
    } finally {
      setBusy(false)
    }
  }

  const legalBases = currentLegalBases()
  const mitigating = factorsCatalog.filter((factor) => factor.kind === 'MITIGATING')
  const aggravating = factorsCatalog.filter((factor) => factor.kind === 'AGGRAVATING')
  const visibleSanctions = sanctionsCatalog.filter((sanction) => !sanctionLevel || sanction.level === sanctionLevel)
  const sanctionGroups = [
    ...ACTOR_ROLE_GROUPS,
    ...Array.from(new Set(visibleSanctions.map((item) => item.actor_role)))
      .filter((role) => role && !ACTOR_ROLE_GROUPS.some((group) => group.value === role))
      .map((role) => ({ value: role, label: role })),
  ]
    .map((group) => ({
      ...group,
      items: visibleSanctions
        .filter((sanction) => sanction.actor_role === group.value)
        .slice()
        .sort((left, right) => (LEVEL_ORDER[left.level] || 9) - (LEVEL_ORDER[right.level] || 9) || String(left.id).localeCompare(String(right.id))),
    }))
    .filter((group) => group.items.length > 0)
  const selectedSanctions = sanctionsCatalog.filter((item) => form.sanctionIds.includes(item.id))
  const mismatchedSanctions = selectedSanctions.filter((item) => actorRole && item.actor_role !== actorRole)
  const sanctionRoleWarning = mismatchedSanctions.length > 0
  const selectedSanctionSummary = [
    ...selectedSanctions.map((item) => item.id),
    ...form.customSanctions.filter((item) => item.label.trim()).map((item) => `${item.label.trim()} (tambahan)`),
  ]
  const allowedFollowupIds = TERLAPOR_FOLLOWUP_IDS_BY_OUTCOME[form.outcome] || []
  const visibleFollowups = followupsCatalog.filter((followup) => allowedFollowupIds.includes(followup.id))
  const analyzedCount = terlapor.filter((item) => analyses.some((analysis) => String(analysis.partyId) === partyIdOf(item))).length

  if (loading) return <p role="status">Memuat analisis per terlapor...</p>

  if (!editable) {
    return <section className="card case-tab-card">
      <h2>Analisis per terlapor</h2>
      {isExamStage && !canEdit && <p className="muted-copy">Hanya Satgas penanggung jawab yang dapat mengubah analisis.</p>}
      {!isExamStage && <p className="muted-copy">
        {['DILAPORKAN', 'PERLU_DILENGKAPI', 'PENELAAHAN'].includes(caseData.status)
          ? 'Analisis dapat diisi setelah kasus masuk tahap Pemeriksaan.'
          : 'Analisis bersifat hanya-baca setelah tahap pemeriksaan selesai.'}
      </p>}
      {error && <p className="error-text" role="alert">{error}</p>}
      <AnalysisSummary analyses={analyses} title="Hasil analisis tersimpan" />
    </section>
  }

  return <section className="card case-tab-card">
    <header className="case-section-heading">
      <h2>Analisis per terlapor</h2>
      <span className="muted-copy">{analyzedCount}/{terlapor.length} terlapor dianalisis{complete ? ' · lengkap' : ''}</span>
    </header>
    {error && <p className="error-text" role="alert">{error}</p>}

    {viewOnly ? <div>
      <Select label="Terlapor *" id="analysis-party" value={partyId} onChange={(event) => selectParty(event.target.value)}>
        <option value="">Pilih terlapor</option>
        {terlapor.map((party) => <option key={partyIdOf(party)} value={partyIdOf(party)}>
          {party.name || 'Terlapor tanpa nama'}{party.category ? ` — ${party.category}` : ''}{party.analyzed ? ' (sudah dianalisis)' : ''}
        </option>)}
      </Select>
      <div className="notice-box" role="status" style={{ marginTop: 12 }}>
        Terlapor ini sudah dianalisis{complete ? ' — seluruh terlapor telah selesai dianalisis' : ''}. Hasilnya ditampilkan baca-saja; klik "Ubah analisis" bila perlu merevisi selama kasus masih tahap Pemeriksaan.
      </div>
      {currentAnalysisView && <div style={{ marginTop: 16 }}>
        <AnalysisReadOnlyCard analysis={currentAnalysisView} />
      </div>}
      <div className="case-action-row" style={{ marginTop: 16 }}>
        <Button type="button" disabled={busy} onClick={startEdit}>Ubah analisis</Button>
      </div>
    </div> : <>
    <Stepper steps={STEPS} current={step} />

    {step === 1 && <div>
      <Select label="Terlapor *" id="analysis-party" value={partyId} onChange={(event) => selectParty(event.target.value)}>
        <option value="">Pilih terlapor</option>
        {terlapor.map((party) => <option key={partyIdOf(party)} value={partyIdOf(party)}>
          {party.name || 'Terlapor tanpa nama'}{party.category ? ` — ${party.category}` : ''}{party.analyzed ? ' (sudah dianalisis)' : ''}
        </option>)}
      </Select>
      {terlapor.length === 0 && <p className="error-text" role="alert">Kasus ini belum memiliki pihak terlapor. Tambahkan pihak terlapor terlebih dahulu.</p>}
      <p className="muted-copy" style={{ marginTop: 12 }}>Progres: {analyzedCount}/{terlapor.length} terlapor dianalisis.</p>
    </div>}

    {step === 2 && <div>
      <div className="case-form-grid">
        <Select label="Hasil analisis *" id="analysis-outcome" value={form.outcome} onChange={(event) => {
          const outcome = event.target.value
          // R24: terlapor terbukti otomatis memakai R04; tidak terbukti memilih R01–R03.
          updateForm({ outcome, sanctionIds: [], customSanctions: [], followupIds: outcome === 'TERBUKTI' ? [SANCTION_FOLLOWUP_ID] : [] })
        }}>
          <option value="">Pilih hasil</option>
          <option value="TERBUKTI">Terbukti</option>
          <option value="TIDAK_TERBUKTI">Tidak terbukti</option>
        </Select>
        <Select label="Jalur *" id="analysis-track" value={form.track} onChange={(event) => {
          const track = event.target.value
          updateForm({ track, violationIds: [], ethicsViolationIds: [], sanctionIds: [], customSanctions: [], masterVersionId: '' })
        }}>
          <option value="PPKPT">PPKPT</option>
          <option value="KODE_ETIK">Kode Etik</option>
        </Select>
      </div>
      <div style={{ marginTop: 14 }}>
        <p style={{ margin: '0 0 6px', fontWeight: 600 }}>
          {form.track === 'PPKPT' ? 'Unsur pelanggaran PPKPT *' : 'Unsur pelanggaran Kode Etik *'}
          <span className="muted-copy" style={{ fontWeight: 400 }}> (boleh pilih lebih dari satu)</span>
        </p>
        {form.track === 'PPKPT'
          ? (violations.length === 0
            ? <p className="muted-copy">Belum ada katalog unsur pelanggaran PPKPT.</p>
            : violations.map((item) => <div key={item.id} style={{ marginBottom: 4 }}>
              <Checkbox
                id={`analysis-violation-${item.id}`}
                label={`${item.label || item.id}${item.description ? ` — ${item.description}` : ''}`}
                checked={form.violationIds.includes(item.id)}
                onChange={(event) => toggleViolation('violationIds', item.id, event.target.checked)}
              />
            </div>))
          : (ethicsViolations.length === 0
            ? <p className="muted-copy">Belum ada katalog unsur pelanggaran Kode Etik.</p>
            : ethicsViolations.map((item) => <div key={item.id} style={{ marginBottom: 4 }}>
              <Checkbox
                id={`analysis-ethics-${item.id}`}
                label={`${item.label || item.id}${item.ethics_level ? ` (${item.ethics_level})` : ''}`}
                checked={form.ethicsViolationIds.includes(item.id)}
                onChange={(event) => toggleViolation('ethicsViolationIds', item.id, event.target.checked)}
              />
            </div>))}
      </div>
      <p className="muted-copy" style={{ marginTop: 10 }}>Jalur Kode Etik dan PPKPT terpisah. Pilih satu jalur untuk unsur yang dianalisis.</p>
    </div>}

    {step === 3 && <div>
      {legalBases.length === 0 ? <p className="muted-copy">Pilih unsur pelanggaran pada langkah sebelumnya untuk melihat dasar hukum.</p> : <div className="case-tab-stack">
        {legalBases.map((basis) => <div key={basis.id} className="notice-box">
          <p><strong>Unsur:</strong> {basis.label} <span className="muted-copy">({basis.id})</span></p>
          <p><strong>Pasal:</strong> {basis.clause?.locator || '—'} — {basis.clause?.summary || '—'}</p>
          <p><strong>Regulasi:</strong> {basis.regulationTitle}{basis.regulationNumber ? ` No. ${basis.regulationNumber}` : ''}</p>
          <p><strong>Versi:</strong> {basis.versionId || '—'}</p>
          {basis.reviewStatus === 'PENDING_LEGAL_APPROVAL' && <p style={{ color: '#9a6700' }}><strong>Status:</strong> Menunggu persetujuan unit hukum (master tetap dapat dipakai dengan badge peringatan).</p>}
        </div>)}
      </div>}
    </div>}

    {step === 4 && <div className="case-tab-stack">
      {[
        { title: 'Faktor meringankan', kind: 'MITIGATING', items: mitigating },
        { title: 'Faktor memberatkan', kind: 'AGGRAVATING', items: aggravating },
      ].map((group) => {
        const customItems = form.customFactors
          .map((factor, index) => ({ factor, index }))
          .filter(({ factor }) => factor.kind === group.kind)
        return <section key={group.kind}>
          <h3>{group.title}</h3>
          {group.items.length === 0 && <p className="muted-copy">Tidak ada faktor.</p>}
          {group.items.map((factor) => {
            const checked = Object.prototype.hasOwnProperty.call(form.factors, factor.id)
            return <div key={factor.id} style={{ marginBottom: 10 }}>
              <Checkbox
                id={`factor-${factor.id}`}
                label={`${factor.label || factor.id}${factor.clause?.locator ? ` (Pasal ${factor.clause.locator})` : ''}`}
                checked={checked}
                onChange={(event) => toggleFactor(factor.id, event.target.checked)}
              />
            </div>
          })}
          {customItems.length > 0 && <div style={{ marginTop: 12 }}>
            <p className="muted-copy" style={{ marginBottom: 6 }}>Faktor tambahan (teks bebas):</p>
            {customItems.map(({ factor, index }) => <div key={index} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12, marginBottom: 10 }}>
              <Input label={`Nama faktor tambahan ${index + 1}`} value={factor.label} maxLength={200} onChange={(event) => updateCustomFactor(index, 'label', event.target.value)} />
              <div style={{ marginTop: 8 }}>
                <Textarea label="Bukti / catatan (opsional)" value={factor.evidenceNote} onChange={(event) => updateCustomFactor(index, 'evidenceNote', event.target.value)} />
              </div>
              <Button variant="outline" type="button" style={{ minHeight: 36, padding: '6px 10px', marginTop: 8 }} onClick={() => removeCustomFactor(index)}>Hapus faktor</Button>
            </div>)}
          </div>}
          <div style={{ marginTop: 8 }}>
            <Button variant="outline" type="button" disabled={customItems.length >= MAX_CUSTOM_FACTORS_PER_KIND} onClick={() => addCustomFactor(group.kind)}>+ Tambah faktor lain (teks bebas)</Button>
            <span className="muted-copy" style={{ marginLeft: 8 }}>{customItems.length}/{MAX_CUSTOM_FACTORS_PER_KIND}</span>
          </div>
        </section>
      })}
    </div>}

    {step === 5 && <div>
      <p className="muted-copy" style={{ marginBottom: 10 }}>
        Pilih rekomendasi Satgas untuk terlapor ini ({form.outcome === 'TERBUKTI' ? 'terbukti' : 'tidak terbukti'}).
        Tindak lanjut untuk korban, saksi, dan kebijakan dipilih pada bagian kesimpulan kasus.
      </p>
      {!form.outcome && <p className="muted-copy">Pilih hasil analisis pada langkah 2 untuk memuat rekomendasi.</p>}
      {form.outcome && visibleFollowups.length === 0 && <p className="muted-copy">Tidak ada rekomendasi per terlapor untuk hasil ini.</p>}
      {visibleFollowups.map((followup) => {
        const isSanctionFollowup = followup.id === SANCTION_FOLLOWUP_ID
        const checked = form.followupIds.includes(followup.id)
        return <div key={followup.id} style={{ marginBottom: 6 }}>
          <Checkbox
            id={`followup-${followup.id}`}
            label={`${followup.id} — ${followup.label || followup.id}${followup.clause?.locator ? ` (Pasal ${followup.clause.locator})` : ''}`}
            checked={checked}
            onChange={(event) => toggleFollowup(followup.id, event.target.checked)}
          />
          {isSanctionFollowup && checked && <div style={{ margin: '8px 0 14px 26px', padding: '12px 14px', border: '1px solid var(--border)', borderRadius: 10 }}>
            <p className="muted-copy" style={{ marginTop: 0 }}>Rincian sanksi administratif — pilih satu atau lebih sanksi yang sesuai hasil pemeriksaan.</p>
            <Select label="Filter tingkat sanksi" id="analysis-sanction-level" value={sanctionLevel} onChange={(event) => {
              setSanctionLevel(event.target.value)
            }}>
              <option value="">Semua tingkat</option>
              <option value="RINGAN">Ringan</option>
              <option value="SEDANG">Sedang</option>
              <option value="BERAT">Berat</option>
            </Select>
            {sanctionRoleWarning && <div className="notice-box" role="alert" style={{ marginTop: 12 }}>
              Perhatian: ada sanksi terpilih dari kelompok role berbeda dari kategori terlapor
              (<strong>{ACTOR_ROLE_LABELS[mismatchedSanctions[0].actor_role] || mismatchedSanctions[0].actor_role}</strong>
              vs <strong>{partyCategory}</strong>). Pastikan pilihan ini sesuai hasil pemeriksaan.
            </div>}
            {sanctionGroups.length === 0 && <p className="muted-copy">Tidak ada sanksi untuk filter ini.</p>}
            <div className="case-tab-stack" style={{ marginTop: 10 }}>
              {sanctionGroups.map((group) => <section key={group.value} className="card" style={{ padding: 14, border: group.value === actorRole ? '2px solid var(--accent)' : '1px solid var(--border)' }}>
                <header className="case-section-heading" style={{ marginBottom: 8 }}>
                  <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>Untuk {group.label}</h3>
                  {group.value === actorRole && <span className="deadline-badge">sesuai kategori terlapor</span>}
                </header>
                {group.items.map((sanction) => <div key={sanction.id} style={{ marginBottom: 4 }}>
                  <Checkbox
                    id={`analysis-sanction-${sanction.id}`}
                    label={`${sanction.id} — ${sanction.label} (${LEVEL_LABELS[sanction.level] || sanction.level})${sanction.clause?.locator ? `, Pasal ${sanction.clause.locator}` : ''}`}
                    checked={form.sanctionIds.includes(sanction.id)}
                    onChange={(event) => updateSanctionIds(event.target.checked
                      ? [...new Set([...form.sanctionIds, sanction.id])]
                      : form.sanctionIds.filter((id) => id !== sanction.id))}
                  />
                </div>)}
              </section>)}
            </div>
            {selectedSanctionSummary.length === 0 && <p className="muted-copy" style={{ marginTop: 8 }}>Pilih minimal satu sanksi.</p>}
            {selectedSanctionSummary.length > 0 && <p className="muted-copy" style={{ marginTop: 8 }}>Sanksi terpilih: {selectedSanctionSummary.join(', ')}</p>}
            <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
              <div className="case-section-heading" style={{ marginBottom: 8 }}>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>Sanksi tambahan (teks bebas)</h3>
                <span className="muted-copy">{form.customSanctions.length}/{MAX_CUSTOM_SANCTIONS}</span>
              </div>
              {form.customSanctions.map((sanction, index) => <div key={index} style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 10 }}>
                <div style={{ flex: '1 1 240px' }}>
                  <Input label={`Nama sanksi tambahan ${index + 1}`} value={sanction.label} maxLength={200} onChange={(event) => updateCustomSanction(index, 'label', event.target.value)} />
                </div>
                <div style={{ flex: '0 1 180px' }}>
                  <Select label="Tingkat (opsional)" id={`analysis-custom-sanction-level-${index}`} value={sanction.severity} onChange={(event) => updateCustomSanction(index, 'severity', event.target.value)}>
                    <option value="">Tanpa tingkat</option>
                    <option value="RINGAN">Ringan</option>
                    <option value="SEDANG">Sedang</option>
                    <option value="BERAT">Berat</option>
                  </Select>
                </div>
                <Button variant="outline" type="button" style={{ minHeight: 44, padding: '8px 12px' }} onClick={() => removeCustomSanction(index)}>Hapus</Button>
              </div>)}
              <Button variant="outline" type="button" disabled={form.customSanctions.length >= MAX_CUSTOM_SANCTIONS} onClick={addCustomSanction}>+ Tambah sanksi lain (teks bebas)</Button>
              <p className="muted-copy" style={{ marginTop: 8 }}>Sanksi tambahan di luar master regulasi, tidak terikat kelompok role terlapor. Tingkat kosong berarti tidak dihitung pada distribusi tingkat sanksi dashboard.</p>
            </div>
          </div>}
        </div>
      })}
    </div>}

    {step === 6 && <div>
      <Textarea
        label="Pertimbangan Satgas untuk terlapor ini (opsional)"
        id="analysis-deliberation"
        value={form.deliberationNote}
        placeholder="Jelaskan alasan untuk terlapor ini: hasil terbukti/tidak terbukti, faktor meringankan/memberatkan, dan dasar pemilihan sanksi atau rekomendasi."
        onChange={(event) => updateForm({ deliberationNote: event.target.value })}
      />
    </div>}

    {stepError && <p className="error-text" role="alert" style={{ marginTop: 12 }}>{stepError}</p>}

    <div className="case-action-row" style={{ marginTop: 16 }}>
      {editing && currentAnalysis && <Button variant="outline" disabled={busy} onClick={cancelEdit}>Batal</Button>}
      {step > 1 && <Button variant="outline" disabled={busy} onClick={goBack}>Sebelumnya</Button>}
      {step < STEPS.length && <Button disabled={busy} onClick={goNext}>Lanjut</Button>}
      {step === STEPS.length && <Button disabled={busy} onClick={submitAnalysis}>{busy ? 'Menyimpan...' : 'Simpan analisis'}</Button>}
    </div>
    </>}

    {!viewOnly && analyses.length > 0 && <div style={{ marginTop: 24 }}>
      <AnalysisSummary analyses={analyses} title="Analisis tersimpan" />
    </div>}
  </section>
}
