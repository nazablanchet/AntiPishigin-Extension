"""
tls_async.py
============
Conexión TLS ASÍNCRONA

Utilizando SSRF (ssrf.py) y la extracción de datos (certificado.py).

Desde consola:  python -m app.services.tls_async https://www.galicia.ar
"""

import asyncio
import socket
import ssl

from cryptography import x509

from app.config import PUERTO_HTTPS, TIMEOUT_CONEXION
from app.errors.errores import DestinoNoPermitidoError, SitioNoRespondeError
from app.services.certificado import ResultadoTLS
from app.services.ssrf import validar_ips


async def resolver_ips_publicas(dominio: str) -> list[str]:
    """ el DNS se espera con await."""
    loop = asyncio.get_running_loop()
    try:
        resultados = await asyncio.wait_for(
            #La funcion getaddrinfo devuelve una lista de tuplas con la informacion de direccionamiento de red para el dominio especificado.
            #[0] familia, [1] tipo, [2] protocolo, [3] canonico, [4] direccion, en la funcion de validar_ips valida todas las ip de la direccion
            loop.getaddrinfo(dominio, PUERTO_HTTPS, proto=socket.IPPROTO_TCP),
            timeout=TIMEOUT_CONEXION,
        )
    except (socket.gaierror, asyncio.TimeoutError) as e:
        raise DestinoNoPermitidoError(f"No se pudo resolver el dominio {dominio}: {e}")
    return validar_ips(dominio, resultados)


async def _leer_certificado(ip: str, dominio: str, contexto: ssl.SSLContext) -> x509.Certificate:
    """Se conecta a `ip`:443 por TLS y devuelve el certificado del servidor.
    Igual que en tls.py: a la IP validada, con server_hostname=dominio."""
    reader, writer = await asyncio.wait_for(
        asyncio.open_connection(host=ip, port=PUERTO_HTTPS, ssl=contexto, server_hostname=dominio),
        timeout=TIMEOUT_CONEXION,
    )
    try:
        der = writer.get_extra_info("ssl_object").getpeercert(binary_form=True)
        return x509.load_der_x509_certificate(der)
    finally:
        # Cerramos siempre, aunque falle la lectura del certificado.
        writer.close()
        try:
            await writer.wait_closed()
        except (OSError, ssl.SSLError):
            pass  # algunos servidores cortan sin despedirse; no importa


async def obtener_certificado(dominio: str) -> ResultadoTLS:
    """Misma lógica que tls.obtener_certificado, con await."""
    ips = await resolver_ips_publicas(dominio)
    contexto_estricto = ssl.create_default_context()

    ultimo_error: Exception | None = None
    for ip in ips:
        try:
            cert = await _leer_certificado(ip, dominio, contexto_estricto)
            return ResultadoTLS(dominio=dominio, certificado=cert, cadena_valida=True)

        except ssl.SSLCertVerificationError as e:
            contexto_lectura = ssl.create_default_context()
            contexto_lectura.check_hostname = False
            contexto_lectura.verify_mode = ssl.CERT_NONE
            try:
                cert = await _leer_certificado(ip, dominio, contexto_lectura)
            except (OSError, ValueError, asyncio.TimeoutError) as e2:
                raise SitioNoRespondeError(
                    f"La cadena de {dominio} es inválida y no se pudo leer el certificado: {e2}"
                )
            return ResultadoTLS(
                dominio=dominio,
                certificado=cert,
                cadena_valida=False,
                motivo=e.verify_message or str(e),
            )

        except (OSError, ValueError, asyncio.TimeoutError) as e:
            # asyncio.TimeoutError es el timeout de wait_for (desde Python 3.11
            # es lo mismo que TimeoutError; lo dejamos explícito para 3.10).
            ultimo_error = e

    raise SitioNoRespondeError(f"No se pudo conectar a {dominio}: {ultimo_error!r}")


# Prueba de consola: python -m app.services.tls https://www.galicia.ar
# if __name__ == "__main__":
#     import json
#     import sys

#     from app.errors.errores import ServicioCertificadosError
#     from app.services.certificado import datos_certificado
#     from app.services.ssrf import extraer_dominio

#     async def _main():
#         url = sys.argv[1] if len(sys.argv) > 1 else input("URL a analizar: ")
#         try:
#             r = await obtener_certificado(extraer_dominio(url))
#             print(json.dumps(datos_certificado(r), indent=2, ensure_ascii=False))
#         except ServicioCertificadosError as e:
#             print(f"{type(e).__name__}: {e}")

#     asyncio.run(_main())
