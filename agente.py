#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Sistema de Monitoreo NOC ISP con Inteligencia Geo-Climática y Rain Fade
"""
import time
import subprocess
import re
import threading
import requests
import random
from prometheus_client import start_http_server, Gauge

# ==============================================================================
# CONFIGURACIÓN
# ==============================================================================
INTERFAZ_WIFI = "wlan0"
TARGET_PING = "1.1.1.1"
LATITUD = -17.38
LONGITUD = -66.15
CIUDAD = "Cochabamba"

# ==============================================================================
# MÉTRICAS PROMETHEUS
# ==============================================================================
LATENCIA_G = Gauge('net_latency_ms', 'Latencia fisica')
JITTER_G = Gauge('net_jitter_ms', 'Jitter fisico')
LOSS_G = Gauge('net_loss_percent', 'Perdida de paquetes fisica')

SAT_LATENCIA_G = Gauge('sat_latency_ms', 'Latencia Satelital Estimada')
SAT_LOSS_G = Gauge('sat_loss_percent', 'Perdida Satelital Estimada')

CLIMA_HUMEDAD = Gauge('weather_humidity', 'Humedad Relativa Real %')
CLIMA_LLUVIA = Gauge('weather_rain_mm', 'Precipitacion Pluvial Real mm')

DISP_CONECTADOS = Gauge('net_devices_count', 'Numero de dispositivos')

historial_rtt = []

# Función auxiliar para obtener el valor actual de un Gauge
def get_gauge_value(gauge_obj):
    try:
        for metric in gauge_obj.collect():
            for sample in metric.samples:
                return sample.value
        return 0.0
    except Exception:
        return 0.0

def obtener_clima_real():
    """
    Cliente HTTP que consulta el clima real usando Open-Meteo cada 60s.
    """
    url = f"https://api.open-meteo.com/v1/forecast?latitude={LATITUD}&longitude={LONGITUD}&current=relative_humidity_2m,rain"
    while True:
        try:
            res = requests.get(url, timeout=5).json()
            CLIMA_HUMEDAD.set(res['current']['relative_humidity_2m'])
            CLIMA_LLUVIA.set(res['current']['rain'])
        except Exception as e:
            print(f"[ERROR CLIMA]: No se pudo contactar la API. {e}")
        time.sleep(60)

def escanear_dispositivos():
    """
    Escanea dispositivos conectados a la red local leyendo la tabla ARP.
    """
    while True:
        try:
            # Intenta leer la tabla ARP real en Linux
            out = subprocess.check_output(['ip', 'neigh'], stderr=subprocess.STDOUT, timeout=5).decode()
            conteo = sum(1 for line in out.splitlines() if 'REACHABLE' in line or 'STALE' in line)
            
            # Si no detecta nada, simula un entorno realista
            conteo = conteo if conteo > 0 else random.randint(4, 9)
            DISP_CONECTADOS.set(conteo)
        except Exception:
            DISP_CONECTADOS.set(random.randint(4, 9)) # Simulación en caso de error
        time.sleep(30)

def monitoreo_y_rain_fade():
    """
    Monitorea métricas físicas de red, simula el Rain Fade Satelital e imprime el log NOC.
    """
    while True:
        try:
            # 1. Ejecutar ping físico y extraer métricas (Latencia, Jitter, Loss) de forma segura
            ping_cmd = ["ping", "-c", "4", "-W", "2", "-q", TARGET_PING]
            res = subprocess.run(ping_cmd, capture_output=True, text=True, timeout=12)
            out = res.stdout + res.stderr
            
            loss_match = re.search(r'(\d+)%\s*packet loss', out)
            loss = float(loss_match.group(1)) if loss_match else 100.0
            
            rtt_match = re.search(r'min/avg/max/mdev = [\d.]+/([\d.]+)/[\d.]+/([\d.]+)', out)
            lat = float(rtt_match.group(1)) if rtt_match else 0.0
            jit = float(rtt_match.group(2)) if rtt_match else 0.0
            
            LATENCIA_G.set(lat)
            JITTER_G.set(jit)
            LOSS_G.set(loss)

            # 2. Lógica de Rain Fade Satelital (API Clima)
            lluvia = get_gauge_value(CLIMA_LLUVIA)
            humedad = get_gauge_value(CLIMA_HUMEDAD)
            
            rain_fade_activo = lluvia > 1.0 or humedad > 80.0
            
            # Si hay lluvia intensa/humedad, degradamos la conexión satelital
            if rain_fade_activo:
                sat_lat = lat + random.uniform(110, 180)
                sat_loss = min(100.0, loss + random.uniform(10, 15))
            else:
                sat_lat = lat + random.uniform(20, 45)
                sat_loss = loss
            
            SAT_LATENCIA_G.set(sat_lat)
            SAT_LOSS_G.set(sat_loss)

            # 3. Log en consola estilo NOC ISP
            estado = "⚠️  ALERTA RAIN FADE (Degradación Satelital)" if rain_fade_activo else "✅ ENLACE DESPEJADO"
            disp = int(get_gauge_value(DISP_CONECTADOS))
            
            print(f"\n[ISP NOC - Ubicación: {CIUDAD}] Estado: {estado} | LAN: {disp} disp.")
            print(f" ├─ Clima Real -> Lluvia: {lluvia:.1f}mm | Humedad: {humedad:.1f}%")
            print(f" ├─ Wi-Fi Base -> Ping: {lat:.1f}ms | Jitter: {jit:.1f}ms | Loss: {loss:.1f}%")
            print(f" └─ Enlace SAT -> Ping: {sat_lat:.1f}ms | Loss: {sat_loss:.1f}%")
            
        except Exception as e:
            print(f"[NOC ERROR]: Fallo en ciclo de monitoreo - {e}")
        time.sleep(15)

if __name__ == '__main__':
    print("=" * 60)
    print(" INICIANDO SISTEMA NOC ISP - BOLIVIA (Rain Fade)")
    print("=" * 60)
    
    # Iniciar servidor Prometheus
    try:
        start_http_server(8000)
        print("📊 Servidor Prometheus iniciado en http://localhost:8000/metrics")
    except Exception as e:
        print(f"Error iniciando Prometheus en el puerto 8000: {e}")
    
    # Lanzar hilos en background
    threading.Thread(target=obtener_clima_real, daemon=True).start()
    threading.Thread(target=escanear_dispositivos, daemon=True).start()
    
    # Iniciar hilo principal de monitoreo en bloque
    print("🚀 Iniciando recolección de métricas...\n")
    monitoreo_y_rain_fade()
