/**
 * Dashboard.jsx — Sistema Predictivo Starlink | Ruta Cbba → SCZ
 * Componente orquestador principal del Centro de Operaciones de Flota
 */
import { useState, useEffect, useMemo } from 'react'
import { useRutaData }   from '../hooks/useMetrics'
import RouteMap          from './BoliviaMap'
import RouteTable        from './ZoneStatusPanel'
import LatencyChart      from './LatencyChart'

function useClock() {
  const [t, setT] = useState(new Date())
  useEffect(() => { const id = setInterval(() => setT(new Date()), 1000); return () => clearInterval(id) }, [])
  return t.toLocaleTimeString('es-BO', { hour12: false })
}

/* ── KPI Bar ── */
function KpiRow({ wifi, climaLocal }) {
  const lat  = wifi?.latencia_ms  ?? null
  const loss = wifi?.perdida_pct  ?? null
  const hum  = climaLocal?.humedad ?? null
  const rain = climaLocal?.lluvia  ?? null

  const latC  = lat  === null ? '' : lat  < 60  ? 'g' : lat  < 150 ? 'y' : 'r'
  const lossC = loss === null ? '' : loss === 0  ? 'g' : loss < 5   ? 'y' : 'r'
  const humC  = hum  === null ? '' : hum  < 75   ? 'g' : hum  < 90  ? 'y' : 'r'
  const rainC = rain === null ? '' : rain === 0   ? 'g' : rain < 1.5 ? 'y' : 'r'

  const fmt  = (v, d=1) => v !== null ? v.toFixed(d) : '—'
  const fmtI = (v)      => v !== null ? Math.round(v) : '—'

  return (
    <div className="kpi-row">
      <div className="kpi">
        <div className="kpi-ico blue">📡</div>
        <div>
          <div className="kpi-lbl">Latencia WiFi (Bus)</div>
          <div className="kpi-val">{fmt(lat)}<span className="kpi-unit">ms</span></div>
          <div className={`kpi-sub ${latC}`}>
            {latC==='g'?'▲ Óptima':latC==='y'?'~ Aceptable':'▼ Alta'}
          </div>
        </div>
      </div>
      <div className="kpi">
        <div className="kpi-ico yellow">📉</div>
        <div>
          <div className="kpi-lbl">Pérdida de Paquetes</div>
          <div className="kpi-val">{fmtI(loss)}<span className="kpi-unit">%</span></div>
          <div className={`kpi-sub ${lossC}`}>
            {lossC==='g'?'✓ Sin pérdida':lossC==='y'?'! Leve':'✗ Crítica'}
          </div>
        </div>
      </div>
      <div className="kpi">
        <div className="kpi-ico cyan">💧</div>
        <div>
          <div className="kpi-lbl">Humedad Local (GPS)</div>
          <div className="kpi-val">{fmtI(hum)}<span className="kpi-unit">%</span></div>
          <div className={`kpi-sub ${humC}`}>
            {humC==='g'?'✓ Normal':humC==='y'?'~ Elevada':'⚠ Muy alta'}
          </div>
        </div>
      </div>
      <div className="kpi">
        <div className="kpi-ico green">🌧️</div>
        <div>
          <div className="kpi-lbl">Precipitación Local</div>
          <div className="kpi-val">{fmt(rain)}<span className="kpi-unit">mm</span></div>
          <div className={`kpi-sub ${rainC}`}>
            {rainC==='g'?'✓ Despejado':rainC==='y'?'~ Llovizna':'⚠ Tormenta'}
          </div>
        </div>
      </div>
    </div>
  )
}

/* ── Sistema Previsión B2B ── */
function PrevisionBanner({ puntos }) {
  const criticos = useMemo(() => puntos.filter(p => p.estado === 2), [puntos])
  const riesgos  = useMemo(() => puntos.filter(p => p.estado === 1), [puntos])
  const nextCrit = criticos[0]

  if (nextCrit) return (
    <div className="alert-critica">
      <div className="alert-critica-ico">🚨</div>
      <div>
        <div className="alert-critica-title">
          ⚠️ ALERTA CRÍTICA — PÉRDIDA DE SEÑAL STARLINK DETECTADA
        </div>
        <div className="alert-critica-body">
          Tormenta severa confirmada en <strong>{nextCrit.nombre}</strong>
          &nbsp;(Lluvia: {nextCrit.lluvia?.toFixed(1)}mm · Humedad: {nextCrit.humedad?.toFixed(0)}%).
          Pérdida total de internet Starlink detectada en los próximos kilómetros.
          Notificando a los pasajeros automáticamente…
        </div>
      </div>
    </div>
  )

  if (riesgos.length > 0) return (
    <div className="prevision warn">
      <span>⚠️</span>
      <span>
        SISTEMA DE PREVISIÓN DE PASAJEROS: [PRECAUCIÓN] —
        Neblina/humedad elevada en {riesgos.length} tramo(s).
        Posible degradación parcial de señal ({riesgos.map(r => r.nombre).join(', ')}).
      </span>
    </div>
  )

  if (puntos.length > 0) return (
    <div className="prevision ok">
      <span>✅</span>
      <span>SISTEMA DE PREVISIÓN DE PASAJEROS: [ÓPTIMO] — Todos los {puntos.length} tramos de la ruta están despejados. Señal Starlink estable.</span>
    </div>
  )

  return null
}

/* ── Haversine distance (km) ── */
function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371, dLat = (lat2-lat1)*Math.PI/180, dLon = (lon2-lon1)*Math.PI/180
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))
}

/* ── Encuentra la próxima estación en ruta (la más cercana no pasada) ── */
function useProximidad(posBus, puntos) {
  return useMemo(() => {
    if (!posBus?.lat || !puntos.length) return null
    let minDist = Infinity, closest = null
    puntos.forEach(p => {
      const d = haversine(posBus.lat, posBus.lon, p.lat, p.lon)
      if (d < minDist) { minDist = d; closest = p }
    })
    const idx = puntos.indexOf(closest)
    return puntos[idx + 1] ?? closest  // siguiente estación adelante en la ruta
  }, [posBus, puntos])
}

/* ── Cuadro de Alerta de Proximidad P2P ── */
function ProximidadAlerta({ siguiente }) {
  if (!siguiente) return null
  const cfg = {
    0: { cls:'s0', ico:'📍', title:`Próxima estación: ${siguiente.nombre}`,
         body:'Conectividad Starlink Óptima 🟢. Sin interferencia climática detectada.' },
    1: { cls:'s1', ico:'⚠️', title:`Alerta preventiva: Aproximándose a ${siguiente.nombre}`,
         body:`Riesgo de intermitencia por niebla/humedad elevada (🟡 ${siguiente.humedad?.toFixed(0)}% hum · ${siguiente.lluvia?.toFixed(1)}mm). Señal puede degradarse.` },
    2: { cls:'s2', ico:'🚨', title:`CRÍTICO: Pérdida total de enlace Starlink en ${siguiente.nombre}`,
         body:`Tormenta severa confirmada (${siguiente.lluvia?.toFixed(1)}mm). Pérdida total de internet en los próximos km 🔴. Notificando a los pasajeros...` },
  }[siguiente.estado ?? 0]
  return (
    <div className={`prox-box ${cfg.cls}`}>
      <div className="prox-ico">{cfg.ico}</div>
      <div><div className="prox-title">{cfg.title}</div><div>{cfg.body}</div></div>
    </div>
  )
}

/* ── Connection Banner ── */
function ConnBanner({ status }) {
  if (status === 'ok') return null
  const isConn = status === 'connecting'
  return (
    <div className={`conn-banner ${isConn ? 'warn' : 'err'}`}>
      {isConn ? '⏳' : '⚠️'}
      {isConn
        ? 'Conectando con agente.py en localhost:8000…'
        : 'Sin conexión con backend Flask. Verifica que agente.py esté corriendo: python agente.py'}
    </div>
  )
}

/* ── Right column: Chart + Table ── */
function RightCol({ puntos, history }) {
  return (
    <div className="right-col">
      {/* WiFi chart */}
      <div className="panel" style={{ flex:'0 0 auto' }}>
        <div className="panel-hdr">
          <div className="panel-title"><span className="panel-ico">📶</span>WiFi Bus — Latencia / Pérdida</div>
          <span className="badge live">En vivo · 5s</span>
        </div>
        <div className="panel-body">
          <div className="chart-wrap"><LatencyChart history={history} /></div>
        </div>
      </div>

      {/* Route table */}
      <div className="panel" style={{ flex:'1 1 auto' }}>
        <div className="panel-hdr">
          <div className="panel-title"><span className="panel-ico">🛣️</span>Ruta Troncal — 8 Puntos</div>
          <span className="badge info">Open-Meteo · 60s</span>
        </div>
        <div className="panel-body">
          <RouteTable puntos={puntos} />
        </div>
      </div>
    </div>
  )
}

/* ── Main Dashboard ── */
export default function Dashboard() {
  const clock = useClock()
  const { puntos, posBus, wifi, climaLocal, history, status, lastUpdate } = useRutaData()
  const siguiente = useProximidad(posBus, puntos)

  const lastStr = lastUpdate
    ? lastUpdate.toLocaleTimeString('es-BO', { hour12: false })
    : '—'

  return (
    <div className="app">
      <div className="scan" />

      {/* Header */}
      <header className="hdr">
        <div className="hdr-brand">
          <div className="hdr-logo">🛰️</div>
          <div>
            <div className="hdr-title">Starlink Predictivo — Monitoreo de Flota</div>
            <div className="hdr-sub">RUTA TRONCAL: COCHABAMBA → SANTA CRUZ · RAIN FADE ENGINE v3.0 · PROYECTO DE GRADO</div>
          </div>
        </div>
        <div className="hdr-right">
          <div className="live-pill"><div className="live-dot"/>EN VIVO</div>
          <div className="hdr-clock">{clock}</div>
        </div>
      </header>

      <ConnBanner status={status} />

      {/* Main */}
      <main className="main">
        {/* KPI cards */}
        <KpiRow wifi={wifi} climaLocal={climaLocal} />

        {/* B2B Previsión Banner */}
        <PrevisionBanner puntos={puntos} />

        {/* Proximidad al siguiente nodo */}
        <ProximidadAlerta siguiente={siguiente} />

        {/* Map + Right col */}
        <div className="body-grid">
          {/* Map */}
          <div className="panel">
            <div className="panel-hdr">
              <div className="panel-title">
                <span className="panel-ico">🗺️</span>
                Mapa de Ruta — Cochabamba · Santa Cruz
              </div>
              <span className="badge live">Polyline · {puntos.length}/8 nodos</span>
            </div>
            <div className="panel-body">
              <RouteMap puntos={puntos} posBus={posBus} />
            </div>
          </div>

          {/* Right col */}
          <RightCol puntos={puntos} history={history} />
        </div>
      </main>

      {/* Footer */}
      <footer className="footer">
        <div style={{ display:'flex', gap:16 }}>
          <span>🔁 Actualización: {lastStr}</span>
          <span>🌐 API: localhost:8000/api/ruta-troncal</span>
          <span>📊 Historial: {history.length} pts</span>
        </div>
        <div>Sistema Predictivo Starlink · Ruta Cbba→SCZ · Proyecto de Grado 2024</div>
      </footer>
    </div>
  )
}
