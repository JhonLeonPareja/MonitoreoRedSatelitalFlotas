/** KPI summary cards shown at the top of the dashboard */
export default function KpiCards({ scalars }) {
  const lat    = scalars.net_latency_ms   ?? '—'
  const loss   = scalars.net_loss_percent ?? '—'
  const devs   = scalars.net_devices_count ?? '—'
  const hum    = scalars.weather_humidity  ?? '—'
  const rain   = scalars.weather_rain_mm   ?? '—'

  const latNum  = typeof lat  === 'number' ? lat  : null
  const lossNum = typeof loss === 'number' ? loss : null

  const latTrend  = latNum  === null ? '' : latNum  < 50  ? 'good' : latNum  < 120 ? 'warn' : 'bad'
  const lossTrend = lossNum === null ? '' : lossNum === 0 ? 'good' : lossNum < 5   ? 'warn' : 'bad'

  const cards = [
    {
      icon: '📡', color: 'blue', label: 'Latencia Física',
      value: typeof lat === 'number' ? lat.toFixed(1) : lat,
      unit: 'ms', trend: latTrend,
      trendText: latTrend === 'good' ? '▲ Óptima' : latTrend === 'warn' ? '▲ Aceptable' : '▼ Alta',
    },
    {
      icon: '📉', color: 'yellow', label: 'Pérdida de Paquetes',
      value: typeof loss === 'number' ? loss.toFixed(0) : loss,
      unit: '%', trend: lossTrend,
      trendText: lossTrend === 'good' ? '✓ Sin pérdida' : lossTrend === 'warn' ? '! Leve' : '✗ Crítica',
    },
    {
      icon: '🖥️', color: 'green', label: 'Dispositivos en LAN',
      value: devs, unit: 'nodos', trend: 'good',
      trendText: 'ARP activos',
    },
    {
      icon: '🌧️', color: 'cyan', label: 'Clima (Humedad / Lluvia)',
      value: typeof hum === 'number' ? hum.toFixed(0) : hum,
      unit: `% / ${typeof rain === 'number' ? rain.toFixed(1) : rain}mm`,
      trend: typeof rain === 'number' && rain > 1.5 ? 'bad' : typeof hum === 'number' && hum > 80 ? 'warn' : 'good',
      trendText: typeof rain === 'number' && rain > 1.5 ? '⚠ Rain Fade' : typeof hum === 'number' && hum > 80 ? '~ Humedad alta' : '✓ Despejado',
    },
  ]

  return (
    <div className="kpi-row">
      {cards.map(c => (
        <div key={c.label} className="kpi-card">
          <div className={`kpi-icon ${c.color}`}>{c.icon}</div>
          <div>
            <div className="kpi-label">{c.label}</div>
            <div className="kpi-value">
              {c.value}
              <span className="kpi-unit">{c.unit}</span>
            </div>
            <div className={`kpi-trend ${c.trend}`}>{c.trendText}</div>
          </div>
        </div>
      ))}
    </div>
  )
}
