"""
errores.py
==========
Las excepciones propias del servicio y cómo se traducen a respuestas HTTP.

Es el equivalente a tu AppError +  de Node:
  - Los services lanzan estas excepciones sin saber nada de HTTP.
  - registrar_manejadores() le dice a FastAPI qué status responder para cada
    una, en un solo lugar. Así los endpoints no necesitan try/except.
"""

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

#La clase padre es ServicioCertificadosError,que es hija de Exception(Clase base de las excepciones en Python). las clases hijas 
#sobrescribe status_code con su propio valor. Si alguna no lo definiera, heredaría el 500 de la padre.
class ServicioCertificadosError(Exception):
    """Clase base. `status_code` es el código HTTP con el que se responde."""
    status_code = 500


class DestinoNoPermitidoError(ServicioCertificadosError):
    """URL inválida, no https, o dominio que apunta a una IP no pública (SSRF).
    El pedido en sí no es aceptable -> 400."""
    status_code = 400


class SitioNoRespondeError(ServicioCertificadosError):
    """No se pudo conectar al sitio (timeout, conexión rechazada, etc.).
    Falló el sitio remoto, no nosotros -> 502."""
    status_code = 502


async def _manejar_error_servicio(request: Request, exc: ServicioCertificadosError) -> JSONResponse:
    # Mismo formato que HTTPException de FastAPI: {"detail": "..."}.
    # El cliente Node lee justamente ese campo.
    return JSONResponse(status_code=exc.status_code, content={"detail": str(exc)})


def registrar_manejadores(app: FastAPI) -> None:
    """Registra el "middleware de errores". Se llama una vez al crear la app.
    Al registrar la clase base, cubre también todas las subclases."""
    app.add_exception_handler(ServicioCertificadosError, _manejar_error_servicio)