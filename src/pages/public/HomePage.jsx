import { Link } from 'react-router-dom'
import {
  BadgeCheck,
  CheckCircle2,
  ClipboardCheck,
  HeartHandshake,
  LockKeyhole,
  MessagesSquare,
  Scale,
  SearchCheck,
  ShieldCheck,
  Ticket,
  UserRound,
} from 'lucide-react'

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

const principles = [
  {
    icon: LockKeyhole,
    title: 'Privasi diperhatikan',
    text: 'Data dan identitas terkait laporan dijaga kerahasiaannya selama proses berlangsung.',
  },
  {
    icon: HeartHandshake,
    title: 'Pendekatan empatik',
    text: 'Penanganan dilakukan dengan menghormati kondisi dan kenyamanan pihak yang terlibat.',
  },
  {
    icon: BadgeCheck,
    title: 'Akses sesuai wewenang',
    text: 'Hanya petugas berwenang sesuai peran dan prosedur yang dapat mengakses informasi laporan.',
  },
  {
    icon: Scale,
    title: 'Penelaahan objektif',
    text: 'Informasi dan bukti yang disampaikan ditinjau secara cermat dan proporsional.',
  },
]

const processSteps = [
  {
    icon: ClipboardCheck,
    title: 'Laporan diterima',
    text: 'Formulir laporan terkirim dan sistem menerbitkan kode tiket beserta PIN.',
  },
  {
    icon: SearchCheck,
    title: 'Verifikasi & penelaahan',
    text: 'Petugas meninjau kelengkapan laporan serta bukti yang disertakan.',
  },
  {
    icon: MessagesSquare,
    title: 'Pemeriksaan',
    text: 'Langkah pemeriksaan dan koordinasi dijalankan sesuai hasil penelaahan.',
  },
  {
    icon: CheckCircle2,
    title: 'Tindak lanjut',
    text: 'Tahap penanganan lanjutan dijalankan dan statusnya dapat dicek berkala.',
  },
]

export default function HomePage() {
  return (
    <>
      <section className="landing-hero">
        <div>
          <h1>Laporkan kekerasan dengan aman dan terstruktur</h1>
          <p>
            Sampaikan dugaan kekerasan di lingkungan kampus tanpa membuat akun.
            Pantau perkembangan laporan dengan kode tiket dan PIN.
          </p>

          <div className="landing-actions">
            <Link to="/lapor" className="btn btn-primary" style={{ textDecoration: 'none' }}>
              Buat Laporan
            </Link>
            <Link to="/cek-status" className="btn btn-outline" style={{ textDecoration: 'none' }}>
              Cek Status Laporan
            </Link>
          </div>
        </div>

        <div className="card landing-steps">
          <h2>Cara melapor</h2>
          <ol>
            {steps.map((text, index) => (
              <li key={text}>
                <span className="landing-step-number">{index + 1}</span>
                <span>{text}</span>
              </li>
            ))}
          </ol>
          <Link to="/cara-melapor" className="landing-more">
            Panduan lengkap →
          </Link>
        </div>
      </section>

      <section className="landing-trust" aria-label="Informasi layanan">
        {assurances.map(({ icon: Icon, title, text }) => (
          <div className="card landing-trust-item" key={title}>
            <Icon size={20} aria-hidden="true" />
            <div>
              <strong>{title}</strong>
              <span>{text}</span>
            </div>
          </div>
        ))}
      </section>

      <section className="landing-info-section" aria-labelledby="landing-principles-title">
        <header className="landing-section-heading">
          <span>PRINSIP UTAMA</span>
          <h2 id="landing-principles-title">Privasi dan keamanan menjadi perhatian utama</h2>
          <p>Setiap laporan ditelaah dengan hati-hati dan ditindaklanjuti sesuai kebutuhan penanganan.</p>
        </header>

        <div className="landing-principles">
          {principles.map(({ icon: Icon, title, text }) => (
            <article className="landing-principle-card" key={title}>
              <Icon size={22} aria-hidden="true" />
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-info-section landing-process-section" aria-labelledby="landing-process-title">
        <header className="landing-section-heading">
          <span>ALUR PROSES</span>
          <h2 id="landing-process-title">Bagaimana laporan Anda ditangani?</h2>
          <p>Setiap laporan melewati tahapan berikut dan dapat dipantau lewat kode tiket serta PIN.</p>
        </header>

        <ol className="landing-process">
          {processSteps.map(({ icon: Icon, title, text }, index) => (
            <li className="landing-process-step" key={title}>
              <span className="landing-process-number">
                {String(index + 1).padStart(2, '0')}
              </span>
              <Icon className="landing-process-icon" size={20} aria-hidden="true" />
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="landing-contact-section" aria-label="Hubungi Satgas PPKPT">
        <div>
          <span className="landing-contact-label">BUTUH INFORMASI?</span>
          <h2>Ingin bertanya sebelum melapor?</h2>
          <p>Hubungi Satgas PPKPT melalui WhatsApp.</p>
        </div>

        <a
          href="https://wa.me/6281323323677?text=Halo%20Satgas%20PPKPT%2C%20saya%20ingin%20bertanya."
          target="_blank"
          rel="noopener noreferrer"
          className="landing-contact-button"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.198-.347.223-.644.075-.297-.149-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.496.099-.198.05-.372-.025-.521-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.262.489 1.694.626.712.227 1.36.195 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.999-3.648-.235-.374a9.86 9.86 0 0 1-1.511-5.26c.002-5.45 4.437-9.884 9.893-9.884 2.64.001 5.122 1.03 6.985 2.896a9.825 9.825 0 0 1 2.892 6.99c-.003 5.45-4.438 9.884-9.886 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.334.157 11.89c0 2.096.547 4.142 1.588 5.946L.06 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.334 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
          </svg>
          Hubungi via WhatsApp
        </a>
      </section>
    </>
  )
}