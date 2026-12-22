// dtos/CertificadoClientDTO.ts
//
// Contrato con el microservicio Python. Los nombres de los campos son
// EXACTAMENTE los que devuelve el JSON de FastAPI (modelos FingerprintInfo y
// CertificadoInfo de main.py). Si cambiás uno, cambiá el otro.
//
// Los hashes llegan como texto hex en minúsculas, 64 caracteres, sin ':'.
// Para guardarlos en la columna BYTEA usá Buffer.from(hex, 'hex').

/** Respuesta de GET /fingerprint (verificación liviana). */
export interface FingerprintInfoDto {
  dominio: string;
  fingerprint: string;        // SHA-256 del certificado completo
  cadenaValida: boolean;      // false = señal de riesgo, NO un error del servicio
  motivo: string | null;      // por qué la cadena no es válida (si no lo es)
}

/** Respuesta de GET /certificado (verificación completa). */
export interface CertificadoInfoDto {
  dominio: string;
  fingerprint: string;        // SHA-256 del certificado completo
  spkiFingerprint: string;    // SHA-256 de la clave pública (SubjectPublicKeyInfo)
  emisor: string;             // emisor completo, ej. "CN=R11,O=Let's Encrypt,C=US"
  emisorOrg: string | null;   // solo el O= del emisor, ej. "Let's Encrypt"
  sans: string[];             // dominios para los que vale el certificado
  notBefore: string;          // ISO 8601 (UTC). Convertilo con new Date(...)
  notAfter: string;           // ISO 8601 (UTC)
  cadenaValida: boolean;
  motivo: string | null;
  sctCount: number;           // constancias de Certificate Transparency incluidas
  ctRegistrado: boolean | null;     // null = crt.sh no respondió ("sin dato")
  emisorVistoEnCt: boolean | null;  // ¿la CA ya había emitido otros? null = crt.sh no respondió
}
