#!/usr/bin/env bash
# =============================================================
#  NOC MULTI-ZONA BOLIVIA — Script de arranque automático
#  Uso: sudo bash start.sh
# =============================================================
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VENV_PYTHON="$DIR/venv/bin/python3"
PROMETHEUS_TEMPLATE="$DIR/prometheus.yml"

# ── Colores ────────────────────────────────────────────────────
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
CYAN='\033[0;36m'; BOLD='\033[1m'; NC='\033[0m'
ok()   { echo -e "${GREEN}[✓]${NC} $1"; }
warn() { echo -e "${YELLOW}[!]${NC} $1"; }
info() { echo -e "${CYAN}[→]${NC} $1"; }
fail() { echo -e "${RED}[✗]${NC} $1"; exit 1; }

echo -e "\n${BOLD}============================================================${NC}"
echo -e "${BOLD}  NOC MULTI-ZONA BOLIVIA — Sistema de Arranque Automático${NC}"
echo -e "${BOLD}============================================================${NC}\n"

# ── 1. Detectar IP real del host ──────────────────────────────
info "Detectando IP del host..."
HOST_IP=$(ip route get 1.1.1.1 2>/dev/null | grep -oP 'src \K[\d.]+' | head -1)
if [[ -z "$HOST_IP" ]]; then
    HOST_IP=$(hostname -I | awk '{print $1}')
fi
[[ -z "$HOST_IP" ]] && fail "No se pudo detectar la IP del host. ¿Hay red disponible?"
ok "IP del host: ${BOLD}$HOST_IP${NC}"

# ── 2. Actualizar prometheus.yml con la IP real ────────────────
info "Actualizando prometheus.yml → target: $HOST_IP:8000"
sed -i "s|HOST_IP|$HOST_IP|g" "$PROMETHEUS_TEMPLATE"
ok "prometheus.yml actualizado"

# ── 3. Verificar entorno Python ────────────────────────────────
info "Verificando entorno Python (venv)..."
[[ ! -f "$VENV_PYTHON" ]] && fail "No se encontró el venv en $VENV_PYTHON"
$VENV_PYTHON -c "import prometheus_client, requests" 2>/dev/null \
    || fail "Faltan dependencias. Ejecuta: $DIR/venv/bin/pip install -r $DIR/requirements.txt"
ok "Dependencias Python OK"

# ── 4. Levantar stack Prometheus + Grafana ────────────────────
info "Levantando contenedores (Prometheus + Grafana)..."
cd "$DIR"
podman compose up -d 2>/dev/null || { warn "podman compose falló, intentando con podman-compose..."; podman-compose up -d; }
ok "Contenedores en ejecución"

# ── 5. Esperar que Prometheus esté listo y recargar config ────
info "Esperando que Prometheus esté listo..."
for i in $(seq 1 12); do
    if curl -sf http://localhost:9090/-/ready &>/dev/null; then
        ok "Prometheus listo (intento $i)"
        break
    fi
    [[ $i -eq 12 ]] && warn "Prometheus tardó en responder, continuando..."
    sleep 2
done

# Recargar config de Prometheus para aplicar la IP actualizada
curl -sf -XPOST http://localhost:9090/-/reload &>/dev/null && ok "Configuración de Prometheus recargada" || warn "No se pudo recargar Prometheus (normal si acaba de iniciar)"

# Restaurar placeholder para próxima ejecución
sed -i "s|$HOST_IP:8000|HOST_IP:8000|g" "$PROMETHEUS_TEMPLATE"

# ── 6. Verificar que Prometheus scrapeó el agente ─────────────
info "Verificando conectividad Prometheus → Agente..."
sleep 5
HEALTH=$(curl -s http://localhost:9090/api/v1/targets 2>/dev/null | python3 -c "
import sys, json
try:
    d = json.load(sys.stdin)
    targets = d.get('data', {}).get('activeTargets', [])
    for t in targets:
        if '8000' in t.get('scrapeUrl',''):
            print(t.get('health','unknown'))
except: print('unknown')
" 2>/dev/null)
if [[ "$HEALTH" == "up" ]]; then
    ok "Prometheus scraped → ${GREEN}UP${NC}"
else
    warn "Target aún no UP (puede tardar ~10s después de iniciar el agente)"
fi

# ── 7. Resumen de URLs ─────────────────────────────────────────
echo ""
echo -e "${BOLD}─────────────────────────────────────────────────────────${NC}"
echo -e "  📡 Métricas del agente : http://localhost:8000/metrics"
echo -e "  🔥 Prometheus          : http://localhost:9090"
echo -e "  📊 Grafana Dashboard   : http://localhost:3000  (admin/admin)"
echo -e "${BOLD}─────────────────────────────────────────────────────────${NC}"
echo ""

# ── 8. Lanzar agente (bloquea el terminal con el log NOC) ──────
echo -e "${BOLD}🚀 Iniciando agente NOC... (Ctrl+C para detener)${NC}\n"
exec "$VENV_PYTHON" "$DIR/agente.py"
