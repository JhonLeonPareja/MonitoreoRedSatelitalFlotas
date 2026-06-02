import { useState, useEffect, useCallback, useRef } from 'react'

const MAX_HIST = 50

export function useRutaData() {
  const [puntos,    setPuntos]    = useState([])
  const [posBus,    setPosBus]    = useState(null)
  const [wifi,      setWifi]      = useState({})
  const [climaLocal,setClimaLocal]= useState(null)
  const [history,   setHistory]   = useState([])
  const [status,    setStatus]    = useState('connecting')
  const [lastUpdate,setLast]      = useState(null)
  const tick = useRef(0)

  const fetchRuta = useCallback(async () => {
    try {
      const r = await fetch('/api/ruta-troncal', { cache: 'no-store' })
      if (!r.ok) throw new Error()
      const d = await r.json()
      setPuntos(d.zonas_fijas ?? [])
      setPosBus(d.posicion_bus ?? null)
      setWifi(d.wifi ?? {})
      setStatus('ok')
      setLast(new Date())
      tick.current++
      setHistory(prev => [...prev.slice(-MAX_HIST + 1), {
        t:     tick.current,
        label: new Date().toLocaleTimeString('es-BO', { hour12: false }),
        latPhys: d.wifi?.latencia_ms ?? 0,
        loss:    d.wifi?.perdida_pct ?? 0,
      }])
    } catch { setStatus('error') }
  }, [])

  const fetchClimaLocal = useCallback(async () => {
    try {
      const r = await fetch('/api/clima-local', { cache: 'no-store' })
      if (!r.ok) return
      setClimaLocal(await r.json())
    } catch {}
  }, [])

  useEffect(() => {
    fetchRuta()
    fetchClimaLocal()
    const r1 = setInterval(fetchRuta,      10000)
    const r2 = setInterval(fetchClimaLocal, 60000)
    return () => { clearInterval(r1); clearInterval(r2) }
  }, [fetchRuta, fetchClimaLocal])

  return { puntos, posBus, wifi, climaLocal, history, status, lastUpdate }
}
