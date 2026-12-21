const OUTCOME_LABELS = { TERBUKTI: 'Terbukti', TIDAK_TERBUKTI: 'Tidak terbukti' }
const TRACK_LABELS = { PPKPT: 'Jalur PPKPT', KODE_ETIK: 'Jalur Kode Etik' }
const CATEGORY_LABELS = {
  MAHASISWA: 'Mahasiswa',
  DOSEN: 'Dosen',
  TENAGA_KEPENDIDIKAN: 'Tenaga kependidikan',
  LAINNYA: 'Lainnya',
}
const LEVEL_LABELS = { RINGAN: 'Ringan', SEDANG: 'Sedang', BERAT: 'Berat' }
const ACTOR_ROLE_LABELS = {
  MAHASISWA: 'Mahasiswa',
  DOSEN_NON_ASN: 'Dosen non-ASN',
  TENDIK_NON_ASN: 'Tenaga kependidikan non-ASN',
  MITRA: 'Mitra',
  PEMIMPIN_NON_ASN: 'Pemimpin perguruan tinggi non-ASN',
}

function basisOf(item = {}) {
  return {
    id: item.id || item.violation_id || item.ethics_violation_id || item.violationId || item.ethicsViolationId || '',
    label: item.label || item.violation_label || item.ethics_violation_label || item.violationLabel || item.ethicsViolationLabel || '',
    clause: item.clause || null,
    regulationTitle: item.regulationTitle || item.regulation_title || item.regulation_id || item.regulationId || '',
    regulationNumber: item.regulationNumber || item.regulation_number || '',
    versionId: item.versionId || item.version_id || '',
    reviewStatus: item.reviewStatus || item.review_status || '',
  }
}

export function AnalysisReadOnlyCard({ analysis }) {
  const legalBasis = analysis.legalBasis
  const factorList = analysis.factors || []
  const followups = analysis.followups || []
  const violationItems = analysis.violations?.length
    ? analysis.violations
    : (analysis.ethicsViolations?.length ? analysis.ethicsViolations : [])
  // R25: satu analisis bisa memuat beberapa unsur pelanggaran sekaligus.
  const legalItems = (violationItems.length > 0 ? violationItems : (legalBasis ? [legalBasis] : []))
    .map(basisOf)
    .filter((item) => item.id || item.label || item.regulationTitle || item.clause)
  const violationLabelFallback = analysis.violationLabel || analysis.ethicsViolationLabel || analysis.violationId || analysis.ethicsViolationId || '—'
  const violationList = legalItems.length > 0 ? legalItems : [{ id: '', label: violationLabelFallback }]
  const sanctions = analysis.sanctions?.length
    ? analysis.sanctions
    : (analysis.sanction ? [analysis.sanction] : (analysis.sanctionIds || []).map((id) => ({ id })))
  const customFactors = (analysis.customFactors || analysis.custom_factors || []).map((factor) => ({
    ...factor,
    id: factor.id != null ? String(factor.id) : '',
    evidenceNote: factor.evidenceNote || factor.evidence_note || '',
  }))
  const customSanctions = (analysis.customSanctions || analysis.custom_sanctions || []).map((sanction) => ({
    ...sanction,
    id: sanction.id != null ? String(sanction.id) : '',
    label: sanction.label || '',
    severity: sanction.severity || sanction.level || '',
  }))
  return <article className="card case-tab-card" style={{ border: '1px solid var(--border)' }}>
    <header className="case-section-heading">
      <div>
        <h3 style={{ margin: 0 }}>{analysis.partyName || `Terlapor #${analysis.partyId || '—'}`}</h3>
        {(CATEGORY_LABELS[analysis.partyCategory] || analysis.partyCategory) && <small className="muted-copy">{CATEGORY_LABELS[analysis.partyCategory] || analysis.partyCategory}</small>}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        <span className="deadline-badge">{OUTCOME_LABELS[analysis.outcome] || analysis.outcome}</span>
        <span className="deadline-badge">{TRACK_LABELS[analysis.track] || analysis.track}</span>
      </div>
    </header>

    <dl className="case-info-dl" style={{ display: 'grid', gap: 10, marginTop: 12 }}>
      <div>
        <dt><strong>Unsur pelanggaran</strong></dt>
        <dd>
          {violationList.length === 1
            ? <>{violationList[0].label || violationList[0].id}{analysis.track === 'KODE_ETIK' ? ' (Kode Etik)' : ''}</>
            : <ul style={{ margin: 0, paddingLeft: 18 }}>
              {violationList.map((item) => <li key={item.id || item.label}>
                {item.label || item.id}{item.id ? <span className="muted-copy"> ({item.id})</span> : null}
              </li>)}
            </ul>}
        </dd>
      </div>
      <div>
        <dt><strong>Dasar hukum</strong></dt>
        <dd>
          {legalItems.length === 0 ? 'Belum tersedia' : <ul style={{ margin: 0, paddingLeft: 18 }}>
            {legalItems.map((item, index) => <li key={item.id || index}>
              {item.regulationTitle}{item.regulationNumber ? ` No. ${item.regulationNumber}` : ''}
              {item.clause?.locator ? `, Pasal ${item.clause.locator}` : ''}
              {item.clause?.summary ? ` — ${item.clause.summary}` : ''}
              <span className="muted-copy"> (versi {analysis.masterVersionId || item.versionId || '—'})</span>
              {item.reviewStatus === 'PENDING_LEGAL_APPROVAL' && <em style={{ color: '#9a6700' }}> — menunggu persetujuan unit hukum</em>}
            </li>)}
          </ul>}
        </dd>
      </div>
      <div>
        <dt><strong>Faktor</strong></dt>
        <dd>
          {factorList.length === 0 && customFactors.length === 0 ? <span className="muted-copy">Tidak ada faktor dipilih.</span> : <ul style={{ margin: 0, paddingLeft: 18 }}>
            {factorList.map((factor) => <li key={factor.id || factor.factorId}>
              {factor.label || factor.id} <small className="muted-copy">({factor.kind === 'MITIGATING' ? 'meringankan' : 'memberatkan'})</small>
              {factor.evidenceNote ? <div className="muted-copy">Bukti: {factor.evidenceNote}</div> : null}
            </li>)}
            {customFactors.map((factor, index) => <li key={`custom-factor-${factor.id || index}`}>
              {factor.label || factor.id} <small className="muted-copy">({factor.kind === 'MITIGATING' ? 'meringankan' : 'memberatkan'}, teks bebas)</small>
              {factor.evidenceNote ? <div className="muted-copy">Bukti: {factor.evidenceNote}</div> : null}
            </li>)}
          </ul>}
        </dd>
      </div>
      <div>
        <dt><strong>Sanksi</strong></dt>
        <dd>
          {analysis.outcome === 'TIDAK_TERBUKTI'
            ? 'Tidak ada sanksi (tidak terbukti)'
            : sanctions.length === 0 && customSanctions.length === 0
              ? 'Tidak ada sanksi dipilih'
              : <ul style={{ margin: 0, paddingLeft: 18 }}>
                {sanctions.map((sanction) => <li key={sanction.id}>
                  {sanction.id ? <strong>{sanction.id}</strong> : null}
                  {sanction.id && (sanction.label || sanction.level) ? ' — ' : ''}
                  {sanction.label || 'Sanksi'}
                  {sanction.level ? ` (${LEVEL_LABELS[sanction.level] || sanction.level})` : ''}
                  {sanction.actor_role ? ` · ${ACTOR_ROLE_LABELS[sanction.actor_role] || sanction.actor_role}` : ''}
                  {sanction.clause?.locator ? `, Pasal ${sanction.clause.locator}` : ''}
                </li>)}
                {customSanctions.map((sanction, index) => <li key={`custom-sanction-${sanction.id || index}`}>
                  {sanction.label || 'Sanksi'}
                  {sanction.severity ? ` (${LEVEL_LABELS[sanction.severity] || sanction.severity})` : ''}
                  {' '}<small className="muted-copy">(teks bebas)</small>
                </li>)}
              </ul>}
        </dd>
      </div>
      <div>
        <dt><strong>Pertimbangan Satgas untuk terlapor ini</strong></dt>
        <dd>{analysis.deliberationNote || <span className="muted-copy">—</span>}</dd>
      </div>
      <div>
        <dt><strong>Rekomendasi Satgas</strong></dt>
        <dd>
          {followups.length === 0 ? <span className="muted-copy">—</span> : <ul style={{ margin: 0, paddingLeft: 18 }}>
            {followups.map((followup) => <li key={followup.id}>
              {followup.label || followup.id}{followup.clause?.locator ? ` (Pasal ${followup.clause.locator})` : ''}
            </li>)}
          </ul>}
        </dd>
      </div>
    </dl>
  </article>
}

export default function AnalysisSummary({ analyses = [], title = 'Analisis per terlapor' }) {
  return <section className="case-tab-stack">
    <h2>{title}</h2>
    {analyses.length === 0
      ? <p className="muted-copy">Belum ada analisis per terlapor yang disimpan.</p>
      : <div className="case-tab-stack">{analyses.map((analysis) => <AnalysisReadOnlyCard key={analysis.id || analysis.partyId} analysis={analysis} />)}</div>}
  </section>
}
