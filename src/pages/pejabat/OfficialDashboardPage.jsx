import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../../components/ui/Button'
import { getOfficialCases } from '../../services/cases'
import { getOfficialDashboardDistribution, getOfficialDashboardSummary } from '../../services/dashboard'

const periods = [['month', 'Bulan'], ['semester', 'Semester'], ['year', 'Tahun']]

function Metric({ label, value, note, danger = false }) {
  return <section className="card official-metric"><span>{label}</span><strong className={danger ? 'metric-danger' : ''}>{value}</strong>{note && <small>{note}</small>}</section>
}

function Distribution({ title, items, unit = '' }) {
  const max = Math.max(...items.map((item) => item.count || item.days || 0), 1)
  return <section className="card official-chart-card"><h2>{title}</h2><div className="official-bars">{items.map((item) => {
    const value = item.count ?? item.days ?? 0
    return <div className="official-bar-row" key={item.label}><span>{item.label}</span><div className="official-bar-track"><span style={{ width: `${(value / max) * 100}%` }} /></div><b>{value}{unit}</b></div>
  })}</div></section>
}

export default function OfficialDashboardPage() {
  const [period, setPeriod] = useState('year')
  const [summary, setSummary] = useState(null)
  const [distribution, setDistribution] = useState(null)
  const [awaiting, setAwaiting] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    Promise.all([
      getOfficialDashboardSummary(period),
      getOfficialDashboardDistribution(period),
      getOfficialCases({ view: 'pending', page: 1, pageSize: 5 }),
    ]).then(([summaryData, distributionData, caseData]) => {
      if (!active) return
      setSummary({
        ...summaryData,
        nearDeadline: distributionData.deadlines?.nearDeadline ?? summaryData.nearDeadline,
        overdue: distributionData.deadlines?.overdue ?? summaryData.overdue,
      })
      setDistribution(distributionData)
      setAwaiting(caseData.items)
      setError('')
    }).catch(() => {
      if (active) setError('Data dashboard gagal dimuat. Silakan coba kembali.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [period, reload])

  const monthlyCases = summary?.monthlyCases || []
  const monthlyMax = Math.max(...monthlyCases, 1)

  return <div className="official-page">
    <header className="official-dashboard-heading"><div><h1>Dashboard</h1><p>Ringkasan penanganan kasus dan rekomendasi</p></div><div className="period-switch" role="group" aria-label="Periode ringkasan">{periods.map(([value, label]) => <button key={value} type="button" aria-pressed={period === value} onClick={() => { setLoading(true); setPeriod(value) }}>{label}</button>)}</div></header>
    {error && <div role="alert" className="case-alert case-alert-error">{error}<Button variant="outline" onClick={() => { setLoading(true); setReload((value) => value + 1) }}>Coba lagi</Button></div>}
    {loading ? <p role="status">Memuat dashboard...</p> : summary && distribution && <>
      <div className="official-metrics-grid">
        <Metric label="Total kasus" value={summary.total} />
        <Metric label="Dalam penanganan" value={summary.inProgress} note="aktif" />
        <Metric label="Menunggu keputusan" value={summary.awaitingDecision} note="perlu ditinjau" />
        <Metric label="Keputusan tercatat" value={summary.decided} />
      </div>

      <div className="official-charts-grid">
        <section className="card official-chart-card">
          <h2>Tren kasus per bulan (2026)</h2>
          <div className="official-month-chart">{distribution.months.map((month, index) => {
            const value = monthlyCases[index] || 0
            return <div key={month} className="official-month-column"><b>{value || ''}</b><span style={{ height: `${Math.max((value / monthlyMax) * 100, value ? 8 : 2)}%` }} /><small>{month}</small></div>
          })}</div>
        </section>
        <Distribution title="Distribusi status kasus" items={distribution.statuses} />
        <Distribution title="Kasus per jenis kekerasan" items={distribution.violenceTypes} />
        <Distribution title="Kasus per kanal laporan" items={distribution.channels} />
        <Distribution title="Kasus per fakultas / unit" items={distribution.faculties} />
        <Distribution title="Kategori terlapor" items={distribution.reportedCategories} />
        <Distribution title="Tingkat sanksi" items={distribution.sanctions} />
        <Distribution title="Rata-rata waktu per tahap (hari)" items={distribution.stageDurations} unit=" hari" />
      </div>

      <div className="official-deadline-grid">
        <Metric label="Mendekati batas waktu" value={summary.nearDeadline} note="kasus" />
        <Metric label="Melewati batas waktu" value={summary.overdue} note="kasus" danger={summary.overdue > 0} />
      </div>

      <section className="card official-table-card">
        <h2>Kasus menunggu keputusan</h2>
        {awaiting.length === 0 ? <p className="official-empty">Tidak ada rekomendasi yang menunggu keputusan.</p> : <div className="table-scroll"><table className="data-table"><thead><tr><th>Kode tiket</th><th>Kesimpulan</th><th>Tingkat sanksi</th><th>Diajukan</th><th>Aksi</th></tr></thead><tbody>{awaiting.map((item) => <tr key={item.id}><td>{item.caseNumber}</td><td>{item.conclusionResult === 'TERBUKTI' ? 'Terbukti' : 'Tidak terbukti'}</td><td>{item.severity || '—'}</td><td>{item.recommendationSubmittedAt || '—'}</td><td><Link className="btn btn-primary" style={{ textDecoration: 'none' }} to={`/pejabat/kasus/${item.id}`}>Tinjau</Link></td></tr>)}</tbody></table></div>}
      </section>
    </>}
  </div>
}
