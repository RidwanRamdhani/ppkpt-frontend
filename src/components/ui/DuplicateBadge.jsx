// DuplicateBadge menandai laporan yang isinya mirip dengan laporan lain dalam
// jendela deteksi backend (SEC-19). caseNumber adalah case_number laporan asal.
export default function DuplicateBadge({ caseNumber, style }) {
  if (!caseNumber) return null
  return (
    <span
      className="case-duplicate-badge"
      style={style}
      title={`Isi laporan mirip dengan kasus ${caseNumber}. Periksa kemungkinan duplikat sebelum melanjutkan.`}
    >
      Kemungkinan duplikat dari {caseNumber}
    </span>
  )
}
