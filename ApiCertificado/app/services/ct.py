"""
ct_async.py
===========
Versión ASÍNCRONA de ct.py: urllib (bloqueante) -> httpx.AsyncClient (await).
Las reglas son las mismas (None si crt.sh falla) y el parseo y la comparación
de emisores se reutilizan de ct.py.
"""

import logging

import asyncio
import httpx


log = logging.getLogger("cert-service.ct_async")

from app.config import (
    CRT_SH_URL,
    PAUSA_REINTENTO_CRT_SH,
    REINTENTOS_CRT_SH,
    TIMEOUT_CRT_SH,
    USER_AGENT,
)
from app.services.ct_parseo import (
    certificado_en_entradas,
    emisor_en_entradas,
    parsear_respuesta,
)

log = logging.getLogger("cert-service.ct_async")


async def _consultar_crt_sh(cliente: httpx.AsyncClient, consulta: str) -> list[dict] | None:
    """Consulta crt.sh y devuelve la lista de entradas, o None si falla.
    Recibe el cliente desde afuera para reutilizar conexiones.
    Igual que en ct.py, reintenta una vez tras una pausa corta."""
    for intento in range(1 + REINTENTOS_CRT_SH):
        try:
            resp = await cliente.get(
                CRT_SH_URL,
                params={"q": consulta, "output": "json"},
                headers={"User-Agent": USER_AGENT},
                timeout=TIMEOUT_CRT_SH,
            )
            resp.raise_for_status()  # 4xx/5xx -> excepción -> reintento o None
            # Acá la respuesta ya llegó: parsearla es cálculo en memoria, no espera red.
            return parsear_respuesta(consulta, resp.text)
        except httpx.HTTPError as e:
            log.warning("Error consultando crt.sh (%s), intento %d: %s", consulta, intento + 1, e)
            if intento < REINTENTOS_CRT_SH:
                # asyncio.sleep (NO time.sleep): espera sin bloquear el event loop
                await asyncio.sleep(PAUSA_REINTENTO_CRT_SH)
    return None


async def analizar_historial(
    cliente: httpx.AsyncClient, dominio: str, emisor_org: str | None, serial_actual: int
) -> tuple[bool | None, bool | None]:
    """Igual que ct.analizar_historial: una sola consulta del historial del
    dominio responde ctRegistrado y emisorVistoEnCt."""
    entradas = await _consultar_crt_sh(cliente, dominio)
    registrado = certificado_en_entradas(entradas, emisor_org, serial_actual)
    visto = emisor_en_entradas(entradas, emisor_org, serial_actual) if emisor_org else None
    return registrado, visto



