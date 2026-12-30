import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const SCRIPT_ID = 'cf-turnstile-script'
const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

let loaderPromise

// Memuat script Turnstile sekali per halaman. render=explicit dipakai agar
// widget dikendalikan React (bukan auto-render dari atribut HTML).
function loadTurnstile() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Turnstile hanya tersedia di browser'))
  }
  if (window.turnstile) return Promise.resolve(window.turnstile)

  if (!loaderPromise) {
    loaderPromise = new Promise((resolve, reject) => {
      const finish = () => {
        if (window.turnstile) resolve(window.turnstile)
        else reject(new Error('Turnstile tidak tersedia'))
      }
      const fail = () => reject(new Error('Gagal memuat Turnstile'))

      const existing = document.getElementById(SCRIPT_ID)
      if (existing) {
        existing.addEventListener('load', finish)
        existing.addEventListener('error', fail)
        return
      }

      const script = document.createElement('script')
      script.id = SCRIPT_ID
      script.src = SCRIPT_SRC
      script.async = true
      script.defer = true
      script.addEventListener('load', finish)
      script.addEventListener('error', fail)
      document.head.appendChild(script)
    })
  }
  return loaderPromise
}

// TurnstileWidget merender widget Cloudflare Turnstile dan meneruskan token ke
// parent. Token bersifat sekali pakai; kirim `resetSignal` yang berubah untuk
// meminta widget menghasilkan token baru setelah submit gagal.
export default function TurnstileWidget({
  siteKey,
  resetSignal = 0,
  onToken,
  onExpire,
  theme = 'light',
}) {
  const containerRef = useRef(null)
  const widgetIdRef = useRef(null)
  const callbacksRef = useRef({ onToken, onExpire })
  const [widgetSize, setWidgetSize] = useState(null)

  useEffect(() => {
    callbacksRef.current = { onToken, onExpire }
  }, [onToken, onExpire])

  // Ukuran normal Turnstile 300px. Jika ruang container lebih sempit (layar
  // mobile kecil), pakai varian compact agar tidak meluber keluar kartu.
  useLayoutEffect(() => {
    const el = containerRef.current
    if (!el || !siteKey) return undefined
    const measure = () => {
      const narrow = el.clientWidth > 0 && el.clientWidth < 300
      setWidgetSize(narrow ? 'compact' : 'normal')
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [siteKey])

  useEffect(() => {
    if (!siteKey || !widgetSize) return undefined

    let disposed = false
    loadTurnstile()
      .then((turnstile) => {
        if (disposed || !containerRef.current || widgetIdRef.current != null) return
        widgetIdRef.current = turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme,
          language: 'id',
          size: widgetSize,
          callback: (token) => callbacksRef.current.onToken?.(token),
          'expired-callback': () => callbacksRef.current.onExpire?.(),
          'error-callback': () => callbacksRef.current.onExpire?.(),
        })
      })
      .catch(() => callbacksRef.current.onExpire?.())

    return () => {
      disposed = true
      const widgetId = widgetIdRef.current
      widgetIdRef.current = null
      if (widgetId != null && window.turnstile) {
        try {
          window.turnstile.remove(widgetId)
        } catch {
          // Widget bisa saja sudah dilepas oleh Turnstile.
        }
      }
    }
  }, [siteKey, theme, widgetSize])

  useEffect(() => {
    if (widgetIdRef.current == null || !window.turnstile) return
    try {
      window.turnstile.reset(widgetIdRef.current)
    } catch {
      // Abaikan: widget mungkin belum siap.
    }
  }, [resetSignal])

  if (!siteKey) return null
  return <div ref={containerRef} className="turnstile-slot" />
}
