const SC = { 0:'s0', 1:'s1', 2:'s2' }
const SL = { 0:'ESTABLE', 1:'RIESGO', 2:'CRÍTICO' }

export default function RouteTable({ puntos }) {
  if (!puntos.length) return (
    <div className="state-box"><div className="spin"/><span>Consultando API de ruta…</span></div>
  )

  return (
    <div style={{ overflowY:'auto', maxHeight:300 }}>
      <table className="route-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Estación</th>
            <th>Clima Actual</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>
          {puntos.map((p, i) => (
            <tr key={p.nombre}>
              <td className="rt-idx">{i + 1}</td>
              <td>
                <div className="rt-name">{p.nombre}</div>
                <div className="rt-meta">{p.lat?.toFixed(4)}, {p.lon?.toFixed(4)}</div>
              </td>
              <td className="rt-clima">
                💧{p.humedad?.toFixed(0)}% / 🌧{p.lluvia?.toFixed(1)}mm
              </td>
              <td>
                <span className={`rt-badge ${SC[p.estado ?? 0]}`}>{SL[p.estado ?? 0]}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
