import { Link } from 'react-router-dom'

export default function HomePage() {
  return <section style={{ maxWidth: 1180, margin: '0 auto', padding: '70px 24px', display: 'grid', gridTemplateColumns: '1.1fr .9fr', gap: 48, alignItems: 'center' }}>
    <div>
      <h1 style={{ fontSize: 44, lineHeight: 1.12, margin: '0 0 20px' }}>Laporkan kekerasan<br />dengan aman dan terstruktur</h1>
      <p style={{ color: 'var(--muted)', maxWidth: 560, lineHeight: 1.7 }}>Sampaikan dugaan kekerasan di lingkungan kampus tanpa membuat akun. Pantau perkembangan laporan dengan kode tiket dan PIN.</p>
      <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
        <Link to="/lapor" className="btn btn-primary" style={{ textDecoration: 'none' }}>Buat Laporan</Link>
        <Link to="/cek-status" className="btn btn-outline" style={{ textDecoration: 'none' }}>Cek Status Laporan</Link>
      </div>
    </div>
    <div className="card" style={{ padding: 32 }}>
      <h2>Cara melapor</h2>
      {['Isi formulir enam langkah: pelapor, korban, terlapor, kejadian, bukti, dan persetujuan.', 'Simpan kode tiket 8 digit dan PIN yang tampil setelah laporan dikirim.', 'Pantau tahap penanganan melalui Cek Status.'].map((text, i) => <div key={text} style={{ display: 'flex', gap: 12, marginTop: 18 }}><b style={{ color: 'var(--accent)' }}>{i + 1}</b><span>{text}</span></div>)}
    </div>
  </section>
}
