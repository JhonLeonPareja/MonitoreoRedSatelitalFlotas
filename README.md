# Sistema de Monitoreo y Mitigación de Red
### Proyecto de Grado — Ingeniería en Sistemas
**Sistema Operativo:** Bazzite (Fedora Inmutable)

---

## Arquitectura del sistema

```
┌─────────────────────────────────────────────────────────────┐
│                        agente.py                            │
│                                                             │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────┐  │
│  │  Hilo Telemetría │  │ Hilo Diagnóstico │  │  Hilo    │  │
│  │  (cada 5s)       │→ │  (cada 15s)      │→ │Mitigación│  │
│  │                  │  │                  │  │(reactivo)│  │
│  │ ping → regex →   │  │ Motor de reglas  │  │  tc HTB  │  │
│  │ Gauge Prometheus │  │ Estado 0/1/2     │  │  QoS     │  │
│  └──────────────────┘  └──────────────────┘  └──────────┘  │
│              ↓                                              │
│  http://localhost:8000/metrics                              │
└─────────────────────────────────────────────────────────────┘
         ↑ scrape cada 5s
┌────────────────────┐      ┌──────────────────────────────┐
│  Prometheus :9090  │  ←→  │  Grafana :3000               │
│  (docker)          │      │  Dashboard: Monitoreo de Red  │
└────────────────────┘      └──────────────────────────────┘
```

## Archivos del proyecto

| Archivo | Descripción |
|---|---|
| `agente.py` | Script principal — 3 capas concurrentes |
| `simulador.py` | Inyector de condiciones adversas para pruebas |
| `prometheus.yml` | Configuración del servidor Prometheus |
| `docker-compose.yml` | Stack Prometheus + Grafana |
| `grafana/` | Dashboards y provisioning de Grafana |
| `agente-monitoreo.service` | Unidad systemd para arranque automático |
| `requirements.txt` | Dependencias Python |

## Métricas Prometheus

| Métrica | Tipo | Descripción |
|---|---|---|
| `network_latency_ms` | Gauge | RTT promedio (ms) |
| `network_jitter_ms` | Gauge | Variación sucesiva de latencia (ms) |
| `network_packet_loss_percent` | Gauge | Pérdida de paquetes ICMP (%) |
| `network_diagnostic_status` | Gauge | 0=Estable, 1=Deg. Física, 2=Saturación |

## Estados del motor de diagnóstico

| Estado | Condición | Significado |
|---|---|---|
| **0 — Estable** | Latencia < 60ms y pérdida < 1% | Red en óptimas condiciones |
| **1 — Degradación Física** | Pérdida > 6% sostenida | Atenuación por distancia o clima |
| **2 — Saturación por Tráfico** | Lat > 120ms, Jitter > 25ms, pérdida < 2% | Hora pico / congestión |

## Instalación

### 1. Instalar dependencia Python

```bash
pip install -r requirements.txt
```

### 2. Ejecutar el agente (requiere sudo para tc)

```bash
sudo python3 agente.py
```

Verificar métricas:

```bash
curl http://localhost:8000/metrics | grep network_
```

### 3. Levantar stack de observabilidad

```bash
# Requiere Docker y Docker Compose
docker compose up -d
```

- **Prometheus:** http://localhost:9090
- **Grafana:** http://localhost:3000 (usuario: `admin` / contraseña: `admin`)

### 4. (Opcional) Instalar como servicio systemd

```bash
sudo cp agente-monitoreo.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now agente-monitoreo
sudo systemctl status agente-monitoreo
```

Ver logs en tiempo real:

```bash
sudo journalctl -u agente-monitoreo -f
```

## Pruebas con el simulador

```bash
# Simular degradación física (activa Estado 1)
sudo python3 simulador.py fisico

# Simular saturación por tráfico (activa Estado 2 tras ~30s)
sudo python3 simulador.py saturacion

# Restaurar condiciones normales
sudo python3 simulador.py normal
```

## Mitigación reactiva (tc HTB)

Cuando se detecta **Estado 2** por **2 ciclos consecutivos** (~30 s), el agente aplica automáticamente:

```
Clase raíz          100 Mbit
├── Crítico (1:10)   70 Mbit garantizados → burst 100 Mbit
│   └── SFQ (anti-starvation)
└── Secundario (1:20) 30 Mbit garantizados → tope 50 Mbit
    └── SFQ
```

Filtro DSCP EF (TOS 0xB8) dirige el tráfico crítico a la clase 1:10.
Al recuperar Estado 0, las reglas se eliminan automáticamente.

## Dependencias del sistema

```bash
# Bazzite / Fedora
sudo rpm-ostree install iproute  # para tc y ip
```

Docker: https://docs.docker.com/engine/install/fedora/
