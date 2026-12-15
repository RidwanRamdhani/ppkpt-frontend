import { useEffect, useMemo, useState } from 'react'
import Button from '../../components/ui/Button'
import Checkbox from '../../components/ui/Checkbox'
import Select from '../../components/ui/Select'
import Stepper from '../../components/ui/Stepper'
import Textarea from '../../components/ui/Textarea'
import { ACTOR_ROLE_BY_CATEGORY } from '../../constants/options'
import AnalysisSummary from './AnalysisSummary'
import { getAnalyses, saveAnalysis } from '../../services/cases'
import { getEthicsViolations, getFactors, getFollowups, getSanctions, getViolations } from '../../services/master'

const STEPS = ['Terlapor', 'Jalur & unsur', 'Dasar hukum', 'Faktor', 'Sanksi', 'Pertimbangan', 'Rekomendasi']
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

const emptyForm = {
  outcome: '',
  track: 'PPKPT',
  violationId: '',
  ethicsViolationId: '',
  sanctionIds: [],
  deliberationNote: '',
  masterVersionId: '',
  factors: {},
  followupIds: [],
}

function formFromAnalysis(analysis) {
  if (!analysis) return { ...emptyForm, factors: {}, followupIds: [], sanctionIds: [] }
  const sanctionIds = analysis.sanctionIds?.length
    ? analysis.sanctionIds
    : (analysis.sanctions?.length ? analysis.sanctions.map((item) => item.id) : (analysis.sanctionId ? [analysis.sanctionId] : []))
  return {
    outcome: analysis.outcome || '',
    track: analysis.track || 'PPKPT',
    violationId: analysis.violationId || '',
    ethicsViolationId: analysis.ethicsViolationId || '',
    sanctionIds,
    deliberationNote: analysis.deliberationNote || '',
    masterVersionId: analysis.masterVersionId || '',
    factors: Object.fromEntries((analysis.factors || []).map((factor) => [factor.id || factor.factorId, factor.evidenceNote || ''])),
    followupIds: analysis.followupIds || [],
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

  const notifyCompleteness = (result) => {
    const parties = result.terlapor || []
    const list = result.analyses || []
    const analyzedCount = result.analyzed_count ?? parties.filter((party) => list.some((analysis) => String(analysis.partyId) === partyIdOf(party))).length
    const totalTerlapor = result.total_terlapor ?? parties.length
    onCompletenessChange?.({
      complete: result.complete ?? (analyzedCount === totalTerlapor),
      analyzedCount,
      totalTerlapor,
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
          const firstId = partyIdOf(parties[0])
          setPartyId(firstId)
          const existing = list.find((item) => String(item.partyId) === firstId)
          setForm(formFromAnalysis(existing))
          setSanctionLevel(existing?.sanction?.level || existing?.sanctions?.[0]?.level || '')
        }
      })
      .catch((loadError) => {
        if (!active) return
        // Satgas non-PJ boleh membaca analisis dari detail kasus (GET analyses
        // khusus PJ), jadi pakai proyeksi detail sebagai fallback read-only.
        if (loadError?.status === 401 || loadError?.status === 403) {
          const list = (caseData.analyses || []).map((item) => ({ ...item, partyId: String(item.partyId ?? item.party_id ?? ''), followupIds: item.followupIds || item.followup_ids || [], factors: item.factors || [] }))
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
          onCompletenessChange?.({ complete: analyzedCount === parties.length, analyzedCount, totalTerlapor: parties.length })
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
    setStep(1)
    setStepError('')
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

  function toggleFollowup(id, checked) {
    setForm((current) => ({
      ...current,
      followupIds: checked
        ? [...new Set([...current.followupIds, id])]
        : current.followupIds.filter((item) => item !== id),
    }))
  }

  function currentLegalBasis() {
    if (form.track === 'KODE_ETIK') {
      const item = ethicsViolations.find((entry) => entry.id === form.ethicsViolationId)
      if (!item) return null
      return {
        label: item.label,
        clause: item.clause || { locator: item.clause_locator, summary: item.clause_summary },
        regulationTitle: item.regulation_title || item.regulation_id || '',
        regulationNumber: item.regulation_number || '',
        versionId: item.version_id || item.versionId || '',
        reviewStatus: item.review_status || item.reviewStatus || '',
      }
    }
    const item = violations.find((entry) => entry.id === form.violationId)
    if (!item) return null
    return {
      label: item.label,
      clause: item.clause || { locator: item.clause_locator, summary: item.clause_summary || item.description },
      regulationTitle: item.regulation_title || item.regulation_id || item.regulation || '',
      regulationNumber: item.regulation_number || item.number || '',
      versionId: item.version_id || item.versionId || '',
      reviewStatus: item.review_status || item.reviewStatus || '',
    }
  }

  function validateStep(number) {
    if (number === 1 && !partyId) return 'Pilih terlapor yang akan dianalisis.'
    if (number === 2) {
      if (!form.outcome) return 'Pilih hasil analisis (terbukti/tidak terbukti).'
      if (form.track === 'PPKPT' && !form.violationId) return 'Pilih unsur pelanggaran PPKPT.'
      if (form.track === 'KODE_ETIK' && !form.ethicsViolationId) return 'Pilih unsur pelanggaran Kode Etik.'
    }
    if (number === 5 && form.outcome === 'TERBUKTI' && form.track === 'PPKPT' && form.sanctionIds.length === 0) {
      return 'Pilih minimal satu alternatif sanksi PPKPT.'
    }
    if (number === 7 && form.followupIds.length === 0) return 'Pilih minimal satu rekomendasi Satgas.'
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
    const legalBasis = currentLegalBasis()
    const payload = {
      party_id: Number(partyId),
      outcome: form.outcome,
      track: form.track,
      violation_id: form.track === 'PPKPT' ? form.violationId : '',
      ethics_violation_id: form.track === 'KODE_ETIK' ? form.ethicsViolationId : '',
      sanction_ids: form.outcome === 'TIDAK_TERBUKTI' ? [] : form.sanctionIds,
      deliberation_note: form.deliberationNote,
      master_version_id: legalBasis?.versionId || form.masterVersionId || '',
      factors: Object.entries(form.factors).map(([factor_id, evidence_note]) => ({ factor_id, evidence_note })),
      followup_ids: form.followupIds,
    }
    setBusy(true)
    try {
      const ok = await onAction(() => saveAnalysis(caseData.id, payload), 'Analisis per terlapor berhasil disimpan.')
      if (ok) {
        await loadAnalyses()
      }
    } catch (submitError) {
      setError(submitError.message || 'Analisis gagal disimpan.')
    } finally {
      setBusy(false)
    }
  }

  const legalBasis = currentLegalBasis()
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

    {step === 2 && <div className="case-form-grid">
      <Select label="Hasil analisis *" id="analysis-outcome" value={form.outcome} onChange={(event) => {
        const outcome = event.target.value
        updateForm({ outcome, sanctionIds: [], followupIds: [] })
      }}>
        <option value="">Pilih hasil</option>
        <option value="TERBUKTI">Terbukti</option>
        <option value="TIDAK_TERBUKTI">Tidak terbukti</option>
      </Select>
      <Select label="Jalur *" id="analysis-track" value={form.track} onChange={(event) => {
        const track = event.target.value
        updateForm({ track, violationId: '', ethicsViolationId: '', sanctionIds: [], masterVersionId: '' })
      }}>
        <option value="PPKPT">PPKPT</option>
        <option value="KODE_ETIK">Kode Etik</option>
      </Select>
      {form.track === 'PPKPT' ? <Select label="Unsur pelanggaran PPKPT *" id="analysis-violation" value={form.violationId} onChange={(event) => updateForm({ violationId: event.target.value, masterVersionId: '' })}>
        <option value="">Pilih unsur</option>
        {violations.map((item) => <option key={item.id} value={item.id}>{item.label || item.id}</option>)}
      </Select> : <Select label="Unsur pelanggaran Kode Etik *" id="analysis-ethics" value={form.ethicsViolationId} onChange={(event) => updateForm({ ethicsViolationId: event.target.value, masterVersionId: '' })}>
        <option value="">Pilih unsur Kode Etik</option>
        {ethicsViolations.map((item) => <option key={item.id} value={item.id}>{item.label || item.id}{item.ethics_level ? ` (${item.ethics_level})` : ''}</option>)}
      </Select>}
      <p className="muted-copy">Jalur Kode Etik dan PPKPT terpisah. Pilih satu jalur untuk unsur yang dianalisis.</p>
    </div>}

    {step === 3 && <div>
      {!legalBasis ? <p className="muted-copy">Pilih unsur pelanggaran pada langkah sebelumnya untuk melihat dasar hukum.</p> : <div className="notice-box">
        <p><strong>Unsur:</strong> {legalBasis.label}</p>
        <p><strong>Pasal:</strong> {legalBasis.clause?.locator || '—'} — {legalBasis.clause?.summary || '—'}</p>
        <p><strong>Regulasi:</strong> {legalBasis.regulationTitle}{legalBasis.regulationNumber ? ` No. ${legalBasis.regulationNumber}` : ''}</p>
        <p><strong>Versi:</strong> {legalBasis.versionId || '—'}</p>
        {legalBasis.reviewStatus === 'PENDING_LEGAL_APPROVAL' && <p style={{ color: '#9a6700' }}><strong>Status:</strong> Menunggu persetujuan unit hukum (master tetap dapat dipakai dengan badge peringatan).</p>}
      </div>}
    </div>}

    {step === 4 && <div className="case-tab-stack">
      {[{ title: 'Faktor meringankan', items: mitigating }, { title: 'Faktor memberatkan', items: aggravating }].map((group) => <div key={group.title}>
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
      </div>)}
    </div>}

    {step === 5 && <div>
      {form.outcome === 'TIDAK_TERBUKTI' ? <div className="notice-box">Kasus tidak terbukti tidak menampilkan sanksi PPKPT.</div> : <>
        <Select label="Filter tingkat sanksi" id="analysis-sanction-level" value={sanctionLevel} onChange={(event) => {
          setSanctionLevel(event.target.value)
        }}>
          <option value="">Semua tingkat</option>
          <option value="RINGAN">Ringan</option>
          <option value="SEDANG">Sedang</option>
          <option value="BERAT">Berat</option>
        </Select>
        <p className="muted-copy" style={{ marginTop: 12 }}>Pilih satu atau lebih sanksi yang sesuai.</p>
        {sanctionRoleWarning && <div className="notice-box" role="alert">
          Perhatian: ada sanksi terpilih dari kelompok role berbeda dari kategori terlapor
          (<strong>{ACTOR_ROLE_LABELS[mismatchedSanctions[0].actor_role] || mismatchedSanctions[0].actor_role}</strong>
          vs <strong>{partyCategory}</strong>). Pastikan pilihan ini sesuai hasil pemeriksaan.
        </div>}
        {sanctionGroups.length === 0 && <p className="muted-copy">Tidak ada sanksi untuk filter ini.</p>}
        <div className="case-tab-stack">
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
                onChange={(event) => updateForm({
                  sanctionIds: event.target.checked
                    ? [...new Set([...form.sanctionIds, sanction.id])]
                    : form.sanctionIds.filter((id) => id !== sanction.id),
                })}
              />
            </div>)}
          </section>)}
        </div>
        {form.track === 'PPKPT' && form.sanctionIds.length === 0 && <p className="muted-copy">Pilih minimal satu sanksi PPKPT.</p>}
        {form.sanctionIds.length > 0 && <p className="muted-copy" style={{ marginTop: 8 }}>Sanksi terpilih: {selectedSanctions.map((item) => item.id).join(', ')}</p>}
      </>}
    </div>}

    {step === 6 && <div>
      <Textarea
        label="Pertimbangan Satgas"
        id="analysis-deliberation"
        value={form.deliberationNote}
        placeholder="Tuliskan alasan/pertimbangan Satgas atas hasil analisis terlapor ini..."
        onChange={(event) => updateForm({ deliberationNote: event.target.value })}
      />
    </div>}

    {step === 7 && <div>
      <p className="muted-copy" style={{ marginBottom: 10 }}>Pilih minimal satu rekomendasi Satgas sesuai hasil analisis ({form.outcome === 'TERBUKTI' ? 'terbukti' : 'tidak terbukti'}).</p>
      {followupsCatalog.length === 0 && <p className="muted-copy">Pilih hasil analisis pada langkah 2 untuk memuat rekomendasi.</p>}
      {followupsCatalog.map((followup) => <div key={followup.id} style={{ marginBottom: 6 }}>
        <Checkbox
          id={`followup-${followup.id}`}
          label={`${followup.id} — ${followup.label || followup.id}${followup.clause?.locator ? ` (Pasal ${followup.clause.locator})` : ''}`}
          checked={form.followupIds.includes(followup.id)}
          onChange={(event) => toggleFollowup(followup.id, event.target.checked)}
        />
      </div>)}
    </div>}

    {stepError && <p className="error-text" role="alert" style={{ marginTop: 12 }}>{stepError}</p>}

    <div className="case-action-row" style={{ marginTop: 16 }}>
      {step > 1 && <Button variant="outline" disabled={busy} onClick={goBack}>Sebelumnya</Button>}
      {step < STEPS.length && <Button disabled={busy} onClick={goNext}>Lanjut</Button>}
      {step === STEPS.length && <Button disabled={busy} onClick={submitAnalysis}>{busy ? 'Menyimpan...' : 'Simpan analisis'}</Button>}
    </div>

    {analyses.length > 0 && <div style={{ marginTop: 24 }}>
      <AnalysisSummary analyses={analyses} title="Analisis tersimpan" />
    </div>}
  </section>
}
