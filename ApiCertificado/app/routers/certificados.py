
import asyncio
 
from fastapi import APIRouter, Depends, Query, Request
 
from app.config import MAX_LARGO_URL
from app.dependencies import verificar_api_key
from app.models.certificado import CertificadoInfo
from app.models.fingersprint import FingerprintInfo  
from app.services import ct, tls
from app.services.certificado import datos_certificado, fingerprint_sha256
from app.services.ssrf import extraer_dominio
 
router = APIRouter(dependencies=[Depends(verificar_api_key)])
 
#Esta route es para obtener el fingerprint de un certificado SSL/TLS de un dominio dado
#.Se realiza una verificación liviana de manera asíncrona.
@router.get("/fingerprint", response_model=FingerprintInfo)
async def fingerprint(url: str = Query(..., max_length=MAX_LARGO_URL)):
    """Verificación liviana (async)."""
    resultado = await tls.obtener_certificado(extraer_dominio(url))
    return FingerprintInfo(
        dominio=resultado.dominio,
        fingerprint=fingerprint_sha256(resultado.certificado),
        cadenaValida=resultado.cadena_valida,
        motivo=resultado.motivo,
    )
 
 
@router.get("/certificado", response_model=CertificadoInfo)
async def certificado(request: Request, url: str = Query(..., max_length=MAX_LARGO_URL)):
    """Verificación completa (async)."""
    resultado = await tls.obtener_certificado(extraer_dominio(url))
    datos = datos_certificado(resultado)  # cálculo puro, no necesita await

    # Cliente HTTP compartido, creado al arrancar en main_async.py.
    http = request.app.state.http

    # UNA consulta del historial responde ctRegistrado y emisorVistoEnCt
    # (ver ct.analizar_historial). serial_number identifica al certificado actual.
    datos["ctRegistrado"], datos["emisorVistoEnCt"] = await ct.analizar_historial(
        http, datos["dominio"], datos["emisorOrg"], resultado.certificado.serial_number
    )

    return CertificadoInfo(**datos)

 