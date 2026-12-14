function InfoCard({ title, rows }) {
  return <section className="card case-info-card"><h2>{title}</h2><dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || 'Tidak tersedia'}</dd></div>)}</dl></section>
}

export default function CaseDataTab({ caseData }) {
  const reporter = caseData.reporter || {}
  const victim = caseData.victim || {}
  const perpetrator = caseData.reportedPerson || {}
  const incidents = caseData.incidents || []
  const types = caseData.violationTypes?.join(', ') || caseData.violationType
  const evidenceLinks = caseData.evidenceLinks || []
  const witnesses = caseData.witnesses || []
  const legalBasis = caseData.legalBasis || []
  const reportedTo = caseData.reportedTo ? `Ya (${caseData.reportedTo})` : 'Ya'

  return <div className="case-info-grid">
    <InfoCard title="Pelapor" rows={[
      ['Nama', reporter.name], ['Usia / gender', [reporter.age, reporter.gender].filter(Boolean).join(' / ')],
      ['Status', reporter.status], ['NIM / NIP / NIK', reporter.identity], ['Fakultas / prodi', reporter.faculty],
      ['WhatsApp', reporter.whatsapp], ['Email', reporter.email],
    ]} />
    <InfoCard title="Korban" rows={[
      ['Nama', victim.name], ['Jenis kelamin', victim.gender], ['Status', victim.status],
      ['Fakultas / prodi', victim.faculty], ['Kontak', victim.contact], ['Hubungan dengan terlapor', victim.relation],
    ]} />
    <InfoCard title="Terlapor" rows={[
      ['Nama', perpetrator.name], ['Status', perpetrator.status], ['NIM / NIP / NIK', perpetrator.identity],
      ['Fakultas / prodi', perpetrator.faculty], ['Hubungan dengan korban', perpetrator.relation],
    ]} />
    <InfoCard title="Kejadian" rows={[
      ['Jumlah kejadian', incidents.length ? `${incidents.length} kejadian` : ''],
      ['Jenis dugaan', types], ['Kanal laporan', caseData.channel],
      ['Sudah lapor ke pihak lain', caseData.reportedElsewhere ? reportedTo : 'Belum'],
    ]} />

    {legalBasis.length > 0 && <section className="card case-description-card"><h2>Landasan hukum</h2>
      <ul>{legalBasis.map((item) => <li key={item.violation_id || item.violationId}>
        <strong>{item.violation || item.violationId}</strong>{' — '}
        {item.regulation}{item.number ? ` No. ${item.number}` : ''}, Pasal {item.locator}
        {item.summary ? `: ${item.summary}` : ''}
        {item.review_status === 'PENDING_LEGAL_APPROVAL' && <em style={{ color: '#9a6700' }}> (menunggu persetujuan unit hukum)</em>}
      </li>)}</ul>
    </section>}

    <section className="card case-description-card"><h2>Kronologi kejadian</h2>
      {incidents.length > 0
        ? <ol>{incidents.map((item) => <li key={item.id ?? `${item.dateStart}-${item.description}`}>
          <strong>{[item.dateStart, item.dateEnd].filter(Boolean).join(' sampai ')}</strong>
          {item.location ? ` — ${item.location}` : ''}: {item.description}
        </li>)}</ol>
        : <p>{caseData.chronology || 'Tidak tersedia'}</p>}
      {caseData.additionalDescription && <p>{caseData.additionalDescription}</p>}
    </section>

    {evidenceLinks.length > 0 && <section className="card case-description-card"><h2>Tautan bukti</h2>
      <ul>{evidenceLinks.map((link) => <li key={link.id ?? link.url}>
        <a href={link.url} target="_blank" rel="noopener noreferrer">{link.url}</a>{link.note ? ` — ${link.note}` : ''}
      </li>)}</ul>
    </section>}

    {witnesses.length > 0 && <section className="card case-description-card"><h2>Saksi</h2>
      <ul>{witnesses.map((witness) => <li key={witness.id ?? witness.name}>
        <strong>{witness.name}</strong>
        {witness.contact ? ` (${witness.contact})` : ''}
        {witness.involvement ? ` — ${witness.involvement}` : ''}
        {witness.note ? `: ${witness.note}` : ''}
      </li>)}</ul>
    </section>}
  </div>
}
