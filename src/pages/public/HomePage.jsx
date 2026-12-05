import { Link } from 'react-router-dom'
import { ShieldCheck, Ticket, UserRound } from 'lucide-react'

const steps = [
  'Isi formulir enam langkah: pelapor, korban, terlapor, kejadian, bukti, dan persetujuan.',
  'Simpan kode tiket 8 digit dan PIN yang tampil setelah laporan dikirim.',
  'Pantau tahap penanganan melalui Cek Status.',
]

const assurances = [
  { icon: UserRound, title: 'Tanpa akun', text: 'Laporan dapat dikirim tanpa registrasi.' },
  { icon: ShieldCheck, title: 'Ditangani Satgas', text: 'Setiap laporan diverifikasi dan ditindaklanjuti Satgas PPKPT.' },
  { icon: Ticket, title: 'Status terlacak', text: 'Pantau penanganan dengan kode tiket dan PIN.' },
]

export default function HomePage() {
  return <>
    <section className="landing-hero">
      <div>
        <h1>Laporkan kekerasan dengan aman dan terstruktur</h1>
        <p>Sampaikan dugaan kekerasan di lingkungan kampus tanpa membuat akun. Pantau perkembangan laporan dengan kode tiket dan PIN.</p>
        <div className="landing-actions">
          <Link to="/lapor" className="btn btn-primary" style={{ textDecoration: 'none' }}>Buat Laporan</Link>
          <Link to="/cek-status" className="btn btn-outline" style={{ textDecoration: 'none' }}>Cek Status Laporan</Link>
        </div>
      </div>
      <div className="card landing-steps">
        <h2>Cara melapor</h2>
        <ol>
          {steps.map((text, index) => <li key={text}><span className="landing-step-number">{index + 1}</span><span>{text}</span></li>)}
        </ol>
        <Link to="/cara-melapor" className="landing-more">Panduan lengkap →</Link>
      </div>
    </section>
    <section className="landing-trust" aria-label="Jaminan layanan">
      {assurances.map(({ icon: Icon, title, text }) => <div className="card landing-trust-item" key={title}>
        <Icon size={20} aria-hidden="true" />
        <div><strong>{title}</strong><span>{text}</span></div>
      </div>)}
    </section>
  </>
}
