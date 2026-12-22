"""
certificado.py
==============
Extracción de datos de un certificado X.509. Lógica PURA: recibe un
certificado ya obtenido y calcula fingerprint, SPKI, emisor, SANs, SCT...
"""

import hashlib
from dataclasses import dataclass

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.x509.oid import NameOID


@dataclass
class ResultadoTLS:
    """Lo que devuelven tls.obtener_certificado.

    cadena_valida=False NO es un error del servicio: es un resultado. Para la
    app anti-phishing un certificado inválido es una señal de riesgo, así que
    igual devolvemos el certificado para poder calcular su fingerprint.
    """
    dominio: str
    certificado: x509.Certificate
    cadena_valida: bool
    motivo: str | None = None   # por qué falló la validación (si falló)


def fingerprint_sha256(cert: x509.Certificate) -> str:
    """SHA-256 del certificado completo (DER), en hex minúsculas sin ':'.

    Siempre SHA-256 fijo (hashes.SHA256()), NO cert.signature_hash_algorithm:
    ese es el hash que usó la CA para firmar y puede ser SHA-384 o None.
    Es el mismo valor que muestran los navegadores y
    `openssl x509 -fingerprint -sha256` (sin los ':').
    """
    return cert.fingerprint(hashes.SHA256()).hex()


def spki_sha256(cert: x509.Certificate) -> str:
    """SHA-256 de la clave pública (SubjectPublicKeyInfo en DER), en hex.

    Si el sitio renueva el certificado pero reutiliza la clave, el fingerprint
    cambia y el SPKI no: renovación probable, no un ataque.
    """
    spki_der = cert.public_key().public_bytes(
        encoding=serialization.Encoding.DER,
        format=serialization.PublicFormat.SubjectPublicKeyInfo,
    )
    return hashlib.sha256(spki_der).hexdigest()


def emisor_org(cert: x509.Certificate) -> str | None:
    """El campo O= del emisor (ej. "Let's Encrypt", "DigiCert Inc"), o None."""
    attrs = cert.issuer.get_attributes_for_oid(NameOID.ORGANIZATION_NAME)
    return attrs[0].value if attrs else None


def sans(cert: x509.Certificate) -> list[str]:
    """Nombres DNS para los que vale el certificado (Subject Alternative Names)."""
    try:
        ext = cert.extensions.get_extension_for_class(x509.SubjectAlternativeName)
        return ext.value.get_values_for_type(x509.DNSName)
    except x509.ExtensionNotFound:
        return []


def sct_count(cert: x509.Certificate) -> int:
    """Cantidad de SCT (Signed Certificate Timestamps) incluidos.

    Cada SCT es una constancia firmada de un log de Certificate Transparency.
    Un certificado público sin SCT es sospechoso (Chrome los exige).
    """
    try:
        ext = cert.extensions.get_extension_for_class(
            x509.PrecertificateSignedCertificateTimestamps
        )
        return len(ext.value)
    except (x509.ExtensionNotFound, ValueError):
        # No está, o está mal formada: la contamos como 0.
        return 0


def datos_certificado(resultado: ResultadoTLS) -> dict:
    """Arma el diccionario con los datos del certificado.

    Las claves coinciden con schemas.CertificadoInfo (y con CertificadoInfoDto
    de TS). Las de CT (ctRegistrado, emisorVistoEnCt) las agrega el router.
    """
    cert = resultado.certificado
    return {
        "dominio": resultado.dominio,
        "fingerprint": fingerprint_sha256(cert),
        "spkiFingerprint": spki_sha256(cert),
        "emisor": cert.issuer.rfc4514_string(),
        "emisorOrg": emisor_org(cert),
        "sans": sans(cert),
        "notBefore": cert.not_valid_before_utc.isoformat(),
        "notAfter": cert.not_valid_after_utc.isoformat(),
        "cadenaValida": resultado.cadena_valida,
        "motivo": resultado.motivo,
        "sctCount": sct_count(cert),
    }
