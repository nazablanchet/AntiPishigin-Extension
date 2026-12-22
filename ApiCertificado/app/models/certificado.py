from pydantic import BaseModel

class CertificadoInfo(BaseModel):
    """Respuesta de GET /certificado (verificación completa)."""
    dominio: str
    fingerprint: str              # SHA-256 del certificado completo
    spkiFingerprint: str          # SHA-256 de la clave pública
    emisor: str                   # emisor completo (formato RFC 4514)
    emisorOrg: str | None         # solo el O= del emisor
    sans: list[str]
    notBefore: str                # ISO 8601 UTC
    notAfter: str                 # ISO 8601 UTC
    cadenaValida: bool
    motivo: str | None = None
    sctCount: int
    ctRegistrado: bool | None     # None = crt.sh no respondió (no es "no está")
    emisorVistoEnCt: bool 