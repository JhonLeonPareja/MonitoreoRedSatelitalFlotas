import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts'

const TT = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{ background:'#0b1e33', border:'1px solid #162d4a', borderRadius:7,
      padding:'8px 12px', fontSize:11, fontFamily:'JetBrains Mono,monospace' }}>
      <div style={{ color:'#475569', marginBottom:4 }}>{label}</div>
      {payload.map(p => (
        <div key={p.name} style={{ color:p.color }}>
          {p.name}: <strong>{Number(p.value).toFixed(1)}{p.name.includes('ms') ? 'ms' : '%'}</strong>
        </div>
      ))}
    </div>
  )
}

export default function LatencyChart({ history }) {
  const data = history.slice(-25)
  if (data.length < 2) return (
    <div className="state-box" style={{ height:160 }}>
      <div className="spin"/><span>Esperando datos WiFi…</span>
    </div>
  )
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top:5, right:12, left:-18, bottom:0 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="label" tick={{ fill:'#475569', fontSize:9 }} tickLine={false} interval="preserveStartEnd" />
        <YAxis tick={{ fill:'#475569', fontSize:9 }} tickLine={false} />
        <Tooltip content={<TT />} />
        <Line type="monotone" dataKey="latPhys" name="Latencia ms" stroke="#22c55e"
          strokeWidth={2} dot={false} isAnimationActive={false} />
        <Line type="monotone" dataKey="loss"    name="Pérdida %"  stroke="#ef4444"
          strokeWidth={1.5} dot={false} isAnimationActive={false} strokeDasharray="4 2" />
      </LineChart>
    </ResponsiveContainer>
  )
}
