#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Sistema de Monitoreo Predictivo de Conectividad Satelital (Starlink)
Ruta Troncal: Cochabamba → Santa Cruz | Proyecto de Grado
"""
import time, subprocess, re, threading, requests
from flask import Flask, jsonify
from flask_cors import CORS

RUTA_TRONCAL = {
    "Cochabamba (Terminal)":  {"lat": -17.3841, "lon": -66.1517},
    "Sacaba":                 {"lat": -17.4042, "lon": -66.0403},
    "Colomi (Zona Niebla)":   {"lat": -17.3392, "lon": -65.9392},
    "El Sillar (Crítico)":    {"lat": -17.1583, "lon": -65.8025},
    "Villa Tunari (Trópico)": {"lat": -16.9722, "lon": -65.4208},
    "Bulo Bulo":              {"lat": -17.2431, "lon": -64.4092},
    "Montero":                {"lat": -17.3386, "lon": -63.2506},
    "Santa Cruz (Terminal)":  {"lat": -17.7863, "lon": -63.1812},
}

_estado_ruta = []
_lock    = threading.Lock()
_lat_ms  = 0.0
_loss    = 0.0
_hist    = []
_pos_bus = {"lat": -17.3841, "lon": -66.1517, "humedad": 0.0, "lluvia": 0.0}


def rain_fade(hum: float, lluvia: float) -> int:
    if lluvia > 1.5:         return 2
    if hum >= 75 or lluvia > 0: return 1
    return 0


def obtener_clima(lat: float, lon: float) -> dict:
    url = (f"https://api.open-meteo.com/v1/forecast"
           f"?latitude={lat}&longitude={lon}"
           f"&current=relative_humidity_2m,rain&forecast_days=1")
    r = requests.get(url, timeout=8).json()["current"]
    return {"humedad": float(r["relative_humidity_2m"]),
            "lluvia":  float(r["rain"])}


def hilo_ruta_troncal():
    global _estado_ruta
    while True:
        puntos = []
        for nombre, coords in RUTA_TRONCAL.items():
            try:
                clima  = obtener_clima(coords["lat"], coords["lon"])
                estado = rain_fade(clima["humedad"], clima["lluvia"])
            except Exception as e:
                print(f"[ERROR clima {nombre}]: {e}")
                clima  = {"humedad": 0.0, "lluvia": 0.0}
                estado = 0
            puntos.append({
                "nombre": nombre,
                "lat":    coords["lat"],
                "lon":    coords["lon"],
                "humedad": clima["humedad"],
                "lluvia":  clima["lluvia"],
                "estado":  estado,
            })
            time.sleep(2)
        with _lock:
            _estado_ruta = puntos
        print(f"[RUTA] {len(puntos)} puntos actualizados.")
        time.sleep(60)


def hilo_wifi_local():
    global _lat_ms, _loss, _hist
    while True:
        try:
            res = subprocess.run(
                ["ping", "-c", "4", "-i", "0.2", "-W", "2", "-q", "1.1.1.1"],
                capture_output=True, text=True, timeout=10
            )
            m_l = re.search(r"(\d+)%\s*packet loss", res.stdout)
            m_r = re.search(r"min/avg/max/mdev = [\d.]+/([\d.]+)", res.stdout)
            _loss   = float(m_l.group(1)) if m_l else 100.0
            _lat_ms = float(m_r.group(1)) if (m_r and _loss < 100) else 0.0
            _hist.append(_lat_ms)
            if len(_hist) > 10: _hist.pop(0)
            print(f"[WIFI] Ping:{_lat_ms:.1f}ms  Loss:{_loss:.0f}%")
        except Exception as e:
            print(f"[ERROR WIFI]: {e}")
        time.sleep(5)


def hilo_posicion_bus():
    global _pos_bus
    while True:
        try:
            ip_data = requests.get("https://ipinfo.io/json", timeout=6).json()
            loc     = ip_data.get("loc", "-17.3841,-66.1517").split(",")
            lat, lon = float(loc[0]), float(loc[1])
            clima   = obtener_clima(lat, lon)
            with _lock:
                _pos_bus = {"lat": lat, "lon": lon,
                            "humedad": clima["humedad"], "lluvia": clima["lluvia"]}
            print(f"[BUS] Pos:{lat:.4f},{lon:.4f}  Hum:{clima['humedad']:.0f}%  Lluvia:{clima['lluvia']:.1f}mm")
        except Exception as e:
            print(f"[ERROR BUS]: {e}")
        time.sleep(30)


app = Flask(__name__)
CORS(app)


@app.route("/api/ruta-troncal")
def api_ruta():
    with _lock:
        zonas = list(_estado_ruta)
        bus   = dict(_pos_bus)
    return jsonify({
        "ts":          time.time(),
        "wifi":        {"latencia_ms": _lat_ms, "perdida_pct": _loss},
        "zonas_fijas": zonas,
        "posicion_bus": bus,
    })


@app.route("/api/clima-local")
def api_clima_local():
    try:
        ip_data = requests.get("https://ipinfo.io/json", timeout=5).json()
        loc     = ip_data.get("loc", "-17.3841,-66.1517").split(",")
        lat, lon = float(loc[0]), float(loc[1])
        clima   = obtener_clima(lat, lon)
        return jsonify({"lat": lat, "lon": lon, **clima})
    except Exception as e:
        return jsonify({"error": str(e), "humedad": 0, "lluvia": 0}), 500


if __name__ == "__main__":
    print("=" * 55)
    print("  STARLINK PREDICTIVO — Ruta Cbba → SCZ | P.Grado")
    print("=" * 55)
    threading.Thread(target=hilo_ruta_troncal, daemon=True).start()
    threading.Thread(target=hilo_wifi_local,   daemon=True).start()
    threading.Thread(target=hilo_posicion_bus, daemon=True).start()
    print("🌐 API → http://localhost:8000/api/ruta-troncal\n")
    app.run(host="0.0.0.0", port=8000, debug=False)
