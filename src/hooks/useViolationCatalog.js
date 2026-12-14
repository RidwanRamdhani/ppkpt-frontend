import { useEffect, useState } from 'react'
import { FALLBACK_VIOLATIONS, getViolationCatalog } from '../services/master'

// useViolationCatalog memuat jenis dugaan + landasan hukum dari BE (#1/#2).
// Selalu punya nilai awal (fallback) agar form tetap bisa dirender saat
// katalog masih dimuat atau gagal; kegagalan tidak memblokir pelaporan.
export function useViolationCatalog() {
  const [items, setItems] = useState(FALLBACK_VIOLATIONS)

  useEffect(() => {
    let active = true
    getViolationCatalog()
      .then((result) => {
        if (active && Array.isArray(result) && result.length > 0) setItems(result)
      })
      .catch(() => {
        // Diamkan: fallback sudah tampil.
      })
    return () => { active = false }
  }, [])

  return items
}
