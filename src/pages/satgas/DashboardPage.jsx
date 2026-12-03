import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../../components/ui/Button'
import StatusBadge from '../../components/ui/StatusBadge'
import { getCases, takeCase } from '../../services/cases'
import { getDashboardDistribution, getDashboardSummary, getDashboardWorkload } from '../../services/dashboard'
import { getDaysLeft, useDeadlineCountdown } from '../../utils/deadline'

const cards = [
  ['total', 'Total kasus'],
  ['verification', 'Perlu verifikasi'],
  ['assigned', 'Kasus saya'],
  ['nearDeadline', 'Mendekati batas'],
  ['overdue', 'Melewati batas'],
]

const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

function DeadlineCell({ deadline }) {
  const { label } = useDeadlineCountdown(deadline?.due_at)
  return <td>{deadline?.due_at ? label : '—'}</td>
}

function needsUrgent(item) {
  if (item.status === 'DILAPORKAN') return true
  const daysLeft = getDaysLeft(item.deadline?.due_at)
  return daysLeft != null && daysLeft <= 2
}

function Bars({ title, items, color = 'var(--accent)' }) {
  const max = Math.max(...items.map((item) => item.count), 1)
  return <section className="card" style={{ padding: 20 }}>
    <h2 style={{ fontSize: 16, margin: '0 0 16px' }}>{title}</h2>
    {items.length === 0 ? <p className="muted-copy">Belum ada data.</p> : <div style={{ display: 'grid', gap: 12 }}>
      {items.map((item) => <div key={item.label} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 120px) minmax(40px, 1fr) 28px', gap: 10, alignItems: 'center', fontSize: 13 }}>
        <span title={item.label} style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.label}</span>
        <div style={{ height: 8, background: '#f1f0ef', borderRadius: 99, overflow: 'hidden' }}><div style={{ width: `${(item.count / max) * 100}%`, height: '100%', background: color, borderRadius: 99 }} /></div>
        <b>{item.count}</b>
      </div>)}
    </div>}
  </section>
}

function WorkloadRail({ items }) {
  const max = Math.max(...items.map((item) => item.count), 1)
  return <div className="workload-track" role="region" aria-label="Beban kasus per anggota" tabIndex={0}>
    {items.map((item) => <div key={item.label} className="workload-slide">
      <span title={item.label} style={{ display: 'block', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13, fontWeight: 700 }}>{item.label}</span>
      <strong style={{ display: 'block', fontSize: 24, lineHeight: 1.2, marginTop: 10 }}>{item.count}</strong>
      <small style={{ display: 'block', color: 'var(--muted)', fontSize: 11, marginBottom: 10 }}>kasus aktif</small>
      <div className="deadline-track"><span style={{ width: `${(item.count / max) * 100}%` }} /></div>
    </div>)}
  </div>
}

export default function DashboardPage() {
  const [summary, setSummary] = useState(null)
  const [distribution, setDistribution] = useState(null)
  const [workload, setWorkload] = useState(null)
  const [unassigned, setUnassigned] = useState(null)
  const [urgent, setUrgent] = useState([])
  const [error, setError] = useState('')
  const [warning, setWarning] = useState('')
  const [actionError, setActionError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    async function load() {
      const results = await Promise.allSettled([
        getDashboardSummary(),
        getDashboardDistribution(),
        getDashboardWorkload(),
        getCases({ page: 1, pageSize: 15, needsAction: true }),
        getCases({ assigned: 'none', page: 1, pageSize: 1 }),
      ])
      if (!active) return
      const [summaryResult, distributionResult, workloadResult, urgentResult, unassignedResult] = results
      if (summaryResult.status === 'fulfilled') setSummary(summaryResult.value)
      if (distributionResult.status === 'fulfilled') setDistribution(distributionResult.value)
      if (workloadResult.status === 'fulfilled') setWorkload(workloadResult.value)
      if (urgentResult.status === 'fulfilled') setUrgent(urgentResult.value.items.filter(needsUrgent).slice(0, 5))
      if (unassignedResult.status === 'fulfilled') setUnassigned(unassignedResult.value.total)
      const failures = results.filter((result) => result.status === 'rejected').length
      if (failures === results.length) {
        setError('Data dashboard gagal dimuat. Silakan coba kembali.')
        setWarning('')
      } else {
        setError('')
        setWarning(failures > 0 ? 'Sebagian data dashboard gagal dimuat.' : '')
      }
      setLoading(false)
    }
    load()
    return () => { active = false }
  }, [reload])

  function retry() {
    setLoading(true)
    setError('')
    setActionError('')
    setReload((value) => value + 1)
  }

  async function assignCase(id) {
    setBusyId(id)
    setActionError('')
    try {
      await takeCase(id)
      const [caseResult, unassignedResult, workloadResult] = await Promise.allSettled([
        getCases({ page: 1, pageSize: 15, needsAction: true }),
        getCases({ assigned: 'none', page: 1, pageSize: 1 }),
        getDashboardWorkload({ fresh: true }),
      ])
      if (caseResult.status === 'fulfilled') setUrgent(caseResult.value.items.filter(needsUrgent).slice(0, 5))
      if (unassignedResult.status === 'fulfilled') setUnassigned(unassignedResult.value.total)
      if (workloadResult.status === 'fulfilled') setWorkload(workloadResult.value)
      if (caseResult.status === 'rejected' && unassignedResult.status === 'rejected' && workloadResult.status === 'rejected') {
        setActionError('Kasus berhasil diambil, tetapi data dashboard gagal dimuat ulang.')
      }
    } catch {
      setActionError('Kasus tidak dapat diambil. Silakan coba kembali.')
    } finally { setBusyId('') }
  }

  if (loading) return <p role="status">Memuat dashboard...</p>
  if (error) return <div role="alert" className="card" style={{ padding: 24 }}>{error}<Button style={{ marginLeft: 12 }} onClick={retry}>Coba lagi</Button></div>

  const metricValues = {
    total: summary?.total,
    verification: summary?.verification,
    assigned: workload?.me,
    nearDeadline: distribution?.deadlines?.nearDeadline,
    overdue: distribution?.deadlines?.overdue,
  }

  const monthly = summary?.monthly || []
  const maxMonthly = Math.max(...monthly, 1)
  const workloadItems = (workload?.byOfficer || []).filter((item) => item.count > 0)
  if (typeof unassigned === 'number' && unassigned > 0) workloadItems.push({ label: 'Belum ditugaskan', count: unassigned })

  return <div style={{ display: 'grid', gap: 20 }}>
    <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
      <div><h1 style={{ fontSize: 28, margin: 0 }}>Dashboard</h1><p style={{ color: 'var(--muted)', marginTop: 4 }}>Ringkasan kasus tahun berjalan</p></div>
      <Link to="/satgas/input-manual" className="btn btn-primary" style={{ textDecoration: 'none' }}>+ Input Manual</Link>
    </header>

    {warning && <div role="status" className="case-alert case-alert-info">{warning}</div>}
    {actionError && <div role="alert" className="case-alert case-alert-error">{actionError}</div>}

    <div className="satgas-metrics">
      {cards.map(([key, label]) => <div className="card" key={key} style={{ padding: 16 }}><div style={{ color: 'var(--muted)', fontSize: 13 }}>{label}</div><strong style={{ display: 'block', fontSize: 28, marginTop: 6, color: key === 'overdue' && metricValues[key] ? 'var(--accent)' : 'var(--text)' }}>{metricValues[key] ?? '—'}</strong></div>)}
    </div>

    <div className="satgas-dashboard-grid">
      <section className="card" style={{ padding: 20 }}>
        <h2 style={{ fontSize: 16, margin: '0 0 18px' }}>Kasus masuk per bulan</h2>
        {monthly.length === 0 ? <p className="muted-copy">Data tren belum tersedia.</p> : <div style={{ minHeight: 160, display: 'flex', alignItems: 'end', justifyContent: 'space-around', gap: 8, borderBottom: '1px solid var(--border)', padding: '12px 0' }}>
          {monthly.map((count, index) => <div key={index} style={{ flex: 1, maxWidth: 42, textAlign: 'center', fontSize: 11, color: 'var(--muted)' }}><b style={{ display: 'block', color: 'var(--text)', marginBottom: 4 }}>{count}</b><div style={{ height: `${Math.max(Math.round((count / maxMonthly) * 140), count ? 6 : 2)}px`, background: index === new Date().getMonth() ? 'var(--accent)' : '#dedbd9', borderRadius: '6px 6px 0 0' }} /><span>{monthLabels[index] || ''}</span></div>)}
        </div>}
      </section>
      <Bars title="Status kasus" items={distribution?.status || []} color="#57534e" />
      <Bars title="Jenis kekerasan" items={distribution?.violations || []} />
      <section className="card" style={{ padding: 20 }}>
        <h2 style={{ fontSize: 16, margin: '0 0 16px' }}>Beban kasus per anggota</h2>
        {workloadItems.length === 0 ? <p className="muted-copy">Belum ada kasus aktif yang ditugaskan.</p> : <WorkloadRail items={workloadItems} />}
      </section>
    </div>

    <section className="card" style={{ padding: 20 }}>
      <h2 style={{ fontSize: 16, margin: '0 0 16px' }}>Perlu tindakan segera</h2>
      {urgent.length === 0 ? <p style={{ color: 'var(--muted)' }}>Tidak ada kasus yang memerlukan tindakan segera.</p> : <div className="table-scroll"><table className="data-table"><thead><tr><th>Kode tiket</th><th>Status</th><th>Batas waktu</th><th>Penanggung jawab</th><th>Aksi</th></tr></thead><tbody>{urgent.map((item) => <tr key={item.id}><td>{item.caseNumber}</td><td><StatusBadge status={item.status} /></td><DeadlineCell deadline={item.deadline} /><td>{item.assignedTo || 'Belum ada'}</td><td>{!item.assignedTo ? <Button disabled={busyId === item.id} onClick={() => assignCase(item.id)}>{busyId === item.id ? 'Memproses...' : 'Ambil Kasus'}</Button> : <Link className="btn btn-outline" style={{ textDecoration: 'none' }} to={`/satgas/kasus/${item.id}`}>Buka</Link>}</td></tr>)}</tbody></table></div>}
    </section>
  </div>
}
