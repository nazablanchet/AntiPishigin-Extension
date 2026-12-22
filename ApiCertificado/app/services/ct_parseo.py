"""
ct_parseo.py
============
Lógica PURA de Certificate Transparency: procesa respuestas de crt.sh que ya
llegaron. No hace red. La comparten ct.py (sync) y ct_async.py (async), igual
que ssrf.py y certificado.py.

Regla importante: None significa "sin dato" (crt.sh falló), NUNCA False.
False significaría "no está en CT", que es una señal de riesgo; confundir un
fallo de red con eso daría falsos positivos.
"""

import json
import logging
import re

log = logging.getLogger("cert-service.ct_parseo")


def parsear_respuesta(consulta: str, cuerpo: str) -> list[dict] | None:
    """Convierte el texto que devolvió crt.sh en una lista de entradas.
    None si no es JSON válido."""
    # crt.sh responde cuerpo vacío o "[]" cuando no hay resultados.
    if not cuerpo.strip():
        return []
    try:
        datos = json.loads(cuerpo)
    except json.JSONDecodeError:
        log.warning("crt.sh devolvió algo que no es JSON para %s", consulta)
        return None
    return datos if isinstance(datos, list) else None


def hay_entradas(entradas: list[dict] | None) -> bool | None:
    """True/False según haya resultados, o None si no hubo respuesta."""
    return None if entradas is None else len(entradas) > 0


def org_de(nombre_emisor: str | None) -> str | None:
    """Extrae el O= de un nombre de emisor ("C=US, O=Let's Encrypt, CN=R11").

    crt.sh y cryptography escriben el emisor con distinto orden y separadores,
    por eso comparamos solo la organización, normalizada en minúsculas.
    """
    if not nombre_emisor:
        return None
    # O= puede venir entre comillas si tiene comas: O="DigiCert, Inc."
    m = re.search(r'(?:^|[,/]\s*)O=("[^"]*"|[^,/]+)', nombre_emisor)
    return m.group(1).strip().strip('"').lower() if m else None

def _serial_de(entrada: dict) -> int | None:
    """Número de serie de una entrada de crt.sh (viene en hex), o None."""
    try:
        return int(entrada.get("serial_number") or "", 16)
    except ValueError:
        return None


def emisor_en_entradas(
    entradas: list[dict] | None,
    emisor_org: str,
    serial_actual: int,
) -> bool | None:
    """¿Esa organización emisora había emitido OTRO certificado para el dominio?
    None si no hubo respuesta de crt.sh.

    Importante: el historial del dominio incluye al propio certificado que
    estamos analizando (si está en CT). Si no lo excluyéramos, la respuesta
    sería casi siempre True y la señal no serviría. Lo excluimos por número de
    serie, que es único por CA y compartido por el certificado final y su
    precertificado (así se excluyen las dos entradas).
    """
    if entradas is None:
        return None
    buscada = emisor_org.strip().lower()
    return any(
        org_de(e.get("issuer_name")) == buscada and _serial_de(e) != serial_actual
        for e in entradas
    )

def certificado_en_entradas(
    entradas: list[dict] | None,
    emisor_org: str | None,
    serial_actual: int,
) -> bool | None:
    """¿El certificado actual aparece en el historial del dominio?

    Lo buscamos por número de serie + organización emisora (el serial es único
    dentro de cada CA). Ventaja frente a buscar por SHA-256: el precertificado
    que se registra en CT tiene OTRO SHA-256 pero el MISMO serial, así que
    también lo encuentra.
    """
    if entradas is None:
        return None
    buscada = emisor_org.strip().lower() if emisor_org else None
    return any(
        _serial_de(e) == serial_actual
        and (buscada is None or org_de(e.get("issuer_name")) == buscada)
        for e in entradas
    )
