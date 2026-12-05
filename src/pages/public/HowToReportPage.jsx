import { Link } from 'react-router-dom'

const steps = [
  { title: 'Pelapor', text: 'Isi data diri dan kontak yang dapat dihubungi. Data ini dipakai Satgas untuk menindaklanjuti laporan.' },
  { title: 'Korban', text: 'Jika Anda bukan korban langsung, isi data korban. Pilih opsi "melapor untuk orang lain" pada langkah ini.' },
  { title: 'Terlapor', text: 'Sebutkan identitas pihak yang diduga melakukan kekerasan. Anda dapat menambahkan lebih dari satu terlapor.' },
  { title: 'Kejadian', text: 'Jelaskan tanggal, lokasi, dan uraian kejadian, lalu pilih jenis dugaan kekerasan. Beberapa kejadian dapat dicatat sekaligus.' },
  { title: 'Bukti', text: 'Tulis kronologi singkat dan unggah minimal satu berkas bukti, misalnya tangkapan layar, foto, atau dokumen.' },
  { title: 'Persetujuan', text: 'Centang pernyataan bahwa data yang disampaikan benar, lalu selesaikan verifikasi keamanan sebelum mengirim.' },
]

const preparation = [
  'Kontak aktif yang bisa dihubungi, seperti nomor WhatsApp dan email.',
  'Kronologi singkat kejadian: apa, kapan, di mana, dan siapa yang terlibat.',
  'Minimal satu berkas bukti pendukung.',
  'Identitas pihak terkait yang diketahui: pelapor, korban, dan terlapor.',
]

const afterSubmit = [
  'Simpan kode tiket dan PIN yang tampil setelah laporan dikirim.',
  'Pantau tahap penanganan melalui halaman Cek Status.',
  'Jika laporan perlu dilengkapi, ikuti petunjuk yang muncul di halaman status.',
  'Jangan membagikan PIN kepada pihak yang tidak berkepentingan.',
]

const faq = [
  { question: 'Apakah saya perlu membuat akun?', answer: 'Tidak. Laporan dapat dikirim tanpa registrasi. Anda hanya perlu menyimpan kode tiket dan PIN untuk memantau status.' },
  { question: 'Apakah saya bisa melapor untuk orang lain?', answer: 'Bisa. Pada langkah Korban, pilih opsi melapor untuk orang lain lalu isi data korban.' },
  { question: 'Apakah bukti wajib dilampirkan?', answer: 'Ya, minimal satu berkas bukti diperlukan agar laporan dapat diverifikasi. Pilih berkas yang paling relevan dan aman untuk dibagikan.' },
  { question: 'Bagaimana cara memantau laporan?', answer: 'Gunakan kode tiket dan PIN pada halaman Cek Status. Simpan keduanya di tempat aman karena akses status memakai kombinasi tersebut.' },
]

export default function HowToReportPage() {
  return <section className="guide-page">
    <header className="guide-hero">
      <h1>Cara melapor</h1>
      <p className="muted-copy">Laporan disusun dalam enam langkah. Siapkan informasi dasar dan bukti pendukung agar laporan dapat diverifikasi dan ditindaklanjuti Satgas PPKPT.</p>
      <div className="landing-actions">
        <Link to="/lapor" className="btn btn-primary" style={{ textDecoration: 'none' }}>Mulai Buat Laporan</Link>
        <Link to="/cek-status" className="btn btn-outline" style={{ textDecoration: 'none' }}>Cek Status Laporan</Link>
      </div>
    </header>

    <section aria-labelledby="guide-steps-title">
      <h2 id="guide-steps-title" className="guide-section-title">Enam langkah pengisian</h2>
      <div className="guide-steps">
        {steps.map((step, index) => <article className="card guide-step" key={step.title}>
          <span className="landing-step-number" aria-hidden="true">{index + 1}</span>
          <div><h3>{step.title}</h3><p>{step.text}</p></div>
        </article>)}
      </div>
    </section>

    <div className="guide-columns">
      <section className="card guide-panel">
        <h2>Siapkan sebelum mulai</h2>
        <ul className="guide-list">{preparation.map((item) => <li key={item}>{item}</li>)}</ul>
      </section>
      <section className="card guide-panel">
        <h2>Setelah laporan dikirim</h2>
        <ul className="guide-list">{afterSubmit.map((item) => <li key={item}>{item}</li>)}</ul>
      </section>
    </div>

    <section aria-labelledby="guide-faq-title">
      <h2 id="guide-faq-title" className="guide-section-title">Pertanyaan umum</h2>
      <div className="guide-faq">
        {faq.map((item) => <details className="card guide-faq-item" key={item.question}>
          <summary>{item.question}</summary>
          <p>{item.answer}</p>
        </details>)}
      </div>
    </section>

    <div className="notice-box guide-emergency" role="note">
      <strong>Dalam keadaan darurat?</strong> Hubungi 112 atau layanan darurat terdekat sebelum melanjutkan pelaporan.
    </div>

    <div className="landing-actions" style={{ marginTop: 0 }}>
      <Link to="/lapor" className="btn btn-primary" style={{ textDecoration: 'none' }}>Buat Laporan Sekarang</Link>
      <Link to="/cek-status" className="btn btn-outline" style={{ textDecoration: 'none' }}>Sudah Punya Kode Tiket</Link>
    </div>
  </section>
}
