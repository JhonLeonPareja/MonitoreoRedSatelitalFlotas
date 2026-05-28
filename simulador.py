#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
simulador.py — Inyector de condiciones de red adversas para pruebas
====================================================================
Simula degradación física y saturación por tráfico usando 'tc netem'
sobre la interfaz loopback o una interfaz real, sin necesitar
conectividad externa real.

USO:
    sudo python3 simulador.py [modo]

    modos disponibles:
        normal     → Sin degradación (limpia reglas)
        fisico     → Simula pérdida >6% (Estado 1)
        saturacion → Simula latencia alta + jitter (Estado 2)

EJEMPLO:
    sudo python3 simulador.py saturacion
"""

import sys
import subprocess
import logging

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)-8s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("simulador")


def run(cmd: list[str]) -> bool:
    logger.info("Ejecutando: %s", " ".join(cmd))
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        logger.warning("  stderr: %s", result.stderr.strip())
    return result.returncode == 0


def limpiar(iface: str) -> None:
    """Elimina todas las reglas tc netem de la interfaz."""
    run(["tc", "qdisc", "del", "dev", iface, "root"])
    logger.info("✅ Interfaz %s restaurada al estado normal.", iface)


def simular_fisico(iface: str) -> None:
    """
    Simula atenuación física: 8% de pérdida de paquetes aleatoria.
    Activa el Estado 1 del agente.
    """
    limpiar(iface)
    run([
        "tc", "qdisc", "add", "dev", iface, "root",
        "netem", "loss", "8%", "delay", "30ms", "10ms"
    ])
    logger.info(
        "⚡ [MODO FÍSICO] Aplicado: pérdida=8%%, delay=30ms±10ms en %s", iface
    )


def simular_saturacion(iface: str) -> None:
    """
    Simula saturación de tráfico: latencia alta + jitter alto, pérdida mínima.
    Activa el Estado 2 del agente tras 2 ciclos de diagnóstico (~30s).
    """
    limpiar(iface)
    run([
        "tc", "qdisc", "add", "dev", iface, "root",
        "netem", "delay", "140ms", "30ms", "distribution", "normal",
        "loss", "0.5%"
    ])
    logger.info(
        "🔥 [MODO SATURACIÓN] Aplicado: delay=140ms±30ms, pérdida=0.5%% en %s", iface
    )


MODOS = {
    "normal":     limpiar,
    "fisico":     simular_fisico,
    "saturacion": simular_saturacion,
}


def main() -> None:
    if len(sys.argv) < 2 or sys.argv[1] not in MODOS:
        print(f"Uso: sudo python3 {sys.argv[0]} [{'|'.join(MODOS.keys())}]")
        sys.exit(1)

    # Detectar interfaz de red activa (excluyendo loopback)
    iface = "lo"
    try:
        result = subprocess.run(
            ["ip", "route", "get", "1.1.1.1"],
            capture_output=True, text=True, timeout=5
        )
        for token in result.stdout.split():
            if token not in ("via", "dev", "src", "uid", "1.1.1.1"):
                iface = token
                break
    except Exception:
        pass

    logger.info("Interfaz seleccionada: %s | Modo: %s", iface, sys.argv[1])
    MODOS[sys.argv[1]](iface)


if __name__ == "__main__":
    main()
