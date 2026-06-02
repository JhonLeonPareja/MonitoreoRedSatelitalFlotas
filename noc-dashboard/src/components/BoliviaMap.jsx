import { MapContainer, TileLayer, CircleMarker, Polyline, Popup, Marker } from 'react-leaflet'
import L from 'leaflet'

const SC = { 0:'s0', 1:'s1', 2:'s2' }
const SL = { 0:'🟢 ESTABLE', 1:'🟡 RIESGO', 2:'🔴 CRÍTICO' }
const SF = { 0:'#22c55e',    1:'#eab308',    2:'#ef4444'   }
const SB = { 0:'#16a34a',    1:'#ca8a04',    2:'#dc2626'   }

const BUS_ICON = L.divIcon({
  className: '',
  html: `<div class="bus-marker"><div class="bus-ring"></div><div class="bus-ring r2"></div><div class="bus-dot"></div></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
})

function BusMarker({ pos }) {
  if (!pos?.lat || !pos?.lon) return null
  return (
    <Marker position={[pos.lat, pos.lon]} icon={BUS_ICON}>
      <Popup>
        <div style={{ minWidth:160 }}>
          <div className="popup-name">🚌 Posición del Bus (GPS-IP)</div>
          <div className="popup-row">
            <span className="popup-lbl">Coordenadas</span>
            <span className="popup-val" style={{fontSize:10}}>{pos.lat.toFixed(4)}, {pos.lon.toFixed(4)}</span>
          </div>
          <div className="popup-row">
            <span className="popup-lbl">Humedad local</span>
            <span className="popup-val">{pos.humedad?.toFixed(0)}%</span>
          </div>
          <div className="popup-row">
            <span className="popup-lbl">Lluvia local</span>
            <span className="popup-val">{pos.lluvia?.toFixed(1)} mm</span>
          </div>
        </div>
      </Popup>
    </Marker>
  )
}

export default function RouteMap({ puntos, posBus }) {
  const positions = puntos.map(p => [p.lat, p.lon])
  const center    = puntos.length > 0
    ? [puntos[Math.floor(puntos.length / 2)].lat, puntos[Math.floor(puntos.length / 2)].lon]
    : [-17.38, -65.5]

  return (
    <div>
      <div className="map-wrap">
        <MapContainer center={center} zoom={7} style={{ width:'100%', height:'100%' }}
          zoomControl attributionControl={false}>
          <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" />

          {positions.length > 1 && (
            <Polyline
              positions={positions}
              pathOptions={{ color:'#0ea5e9', weight:3, opacity:.65, dashArray:'8 4' }}
            />
          )}

          <BusMarker pos={posBus} />

          {puntos.map((p, i) => (
            <CircleMarker key={p.nombre} center={[p.lat, p.lon]}
              radius={p.estado === 2 ? 14 : p.estado === 1 ? 11 : 9}
              pathOptions={{ color:SB[p.estado], fillColor:SF[p.estado], fillOpacity:.88, weight:2 }}>
              <Popup>
                <div style={{ minWidth:175 }}>
                  <div className="popup-name">📍 {i + 1}. {p.nombre}</div>
                  <div className="popup-row">
                    <span className="popup-lbl">Humedad</span>
                    <span className="popup-val">{p.humedad?.toFixed(0)}%</span>
                  </div>
                  <div className="popup-row">
                    <span className="popup-lbl">Precipitación</span>
                    <span className="popup-val">{p.lluvia?.toFixed(1)} mm</span>
                  </div>
                  <div className="popup-row">
                    <span className="popup-lbl">Coordenadas</span>
                    <span className="popup-val" style={{ fontSize:10 }}>{p.lat.toFixed(4)}, {p.lon.toFixed(4)}</span>
                  </div>
                  <div className={`popup-badge ${SC[p.estado]}`}>{SL[p.estado]}</div>
                </div>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>
      <div className="map-legend">
        {[['g','Estable (Lluvia=0, Hum<75%)'],['y','Riesgo (Niebla/Hum≥75%)'],['r','Crítico (Lluvia>1.5mm)']].map(([c,l]) => (
          <div key={c} className="leg-item"><div className={`leg-dot ${c}`}/><span>{l}</span></div>
        ))}
      </div>
    </div>
  )
}
