from pydantic import BaseModel

class FingerprintInfo(BaseModel):
    """Respuesta de GET /fingerprint (verificación liviana)."""
    dominio: str
    fingerprint: str              # SHA-256 hex minúsculas, 64 caracteres, sin ':'
    cadenaValida: bool            # false = señal de riesgo, NO un error
    motivo: str | None = None     # por qué la cadena no es válida (si no lo es)