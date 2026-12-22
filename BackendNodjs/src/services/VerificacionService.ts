// services/verificacion.service.ts
//
// Lógica de verificación:
//
//   PRIMERA VISITA (el usuario no guardó el dominio):
//     chequeos del dominio (dominio.service.ts) + GET /certificado
//     -> nivel de riesgo + motivos, para que el usuario decida si lo guarda.
//
//   VISITAS SIGUIENTES:
//     1. LIVIANA  -> GET /fingerprint. Si coincide con el 'active' guardado: ok.
//     2. COMPLETA -> GET /certificado, solo si no coincide. Se calcula el
//                    riesgo con SPKI, emisor, SCT y CT.
//
// El acceso a la base está detrás de la interfaz FingerprintRepositorio; la
// implementación con TypeORM está en fingerprint.repositorio.ts.

import type { CertificadoInfoDto } from '../dtos/CertificadoClientDTO.js';
import { CertificateClient, hexABuffer } from './CertificateClient.js';
import { evaluarDominio, normalizarDominio, peorNivel } from './DominioService.js';
import type { RiskLevel } from '../types/risk.leves.js';

// Mismo tipo que en tu entidad de verification_events. Si ya lo exportás
// de ahí, importalo en vez de redefinirlo.


/** Lo mínimo que necesitamos del fingerprint 'active' guardado.
 *  Acepta Buffer (columna BYTEA) o texto hex (columna varchar/text). */
export interface FingerprintGuardado {
  fingerprint: Buffer | string;
  spkiFingerprint: Buffer | string;
  issuerOrg: string | null;
}

export interface FingerprintRepositorio {
  /** El fingerprint 'active' del par (usuario, dominio), o null si no lo guardó. */
  buscarActivo(userId: string, dominio: string): Promise<FingerprintGuardado | null>;
  /** Los dominios que el usuario ya guardó (para detectar imitaciones). */
  listarDominios(userId: string): Promise<string[]>;
}

/** Resultado de analizar un sitio que el usuario todavía no guardó. */
export interface ResultadoPrimeraVisita {
  tipo: 'sin_registro';
  nivel: RiskLevel;
  motivos: string[];
  certificado: CertificadoInfoDto;
}

export type ResultadoVerificacion =
  // Primera visita: se muestra el análisis y se pregunta si quiere guardarlo.
  | ResultadoPrimeraVisita
  // Coincidió en la verificación liviana: el camino rápido de todos los días.
  | { tipo: 'liviana'; nivel: 'ok'; dominio: string }
  // No coincidió: hubo verificación completa y cálculo de riesgo.
  | { tipo: 'completa'; nivel: RiskLevel; motivos: string[]; certificado: CertificadoInfoDto };

/** El servicio Python solo usa el hostname, así que le mandamos siempre
 *  "https://<dominio>". Así también acepta que el usuario mande "galicia.ar"
 *  sin el https:// (Python exige https://). */
function urlDe(dominio: string): string {
  return `https://${dominio}`;
}

/** Pasa un fingerprint guardado (Buffer o hex) a Buffer para comparar bytes. */
function aBuffer(valor: Buffer | string): Buffer {
  return Buffer.isBuffer(valor) ? valor : hexABuffer(valor.replace(/:/g, '').toLowerCase());
}

export class VerificacionService {
  constructor(
    private readonly certs: CertificateClient,
    private readonly repo: FingerprintRepositorio,
  ) {}

  async verificarVisita(userId: string, url: string): Promise<ResultadoVerificacion> {
    // Normalizamos en Node para buscar en la base SIN conectarnos todavía al
    // sitio. Da el mismo resultado que Python (minúsculas + punycode).
    const dominio = normalizarDominio(url);
    const guardado = await this.repo.buscarActivo(userId, dominio);

    if (!guardado) {
      return this.analizarPrimeraVisita(userId, dominio);
    }

    // --- Verificación liviana ----------------------------------------------
    // Los errores del cliente (DestinoNoPermitidoError, SitioNoRespondeError...)
    // son AppError: se dejan subir y tu middleware de errores responde el status.
    const liviano = await this.certs.obtenerFingerprint(urlDe(dominio));

    // Comparamos BYTES: .equals() compara contenido (=== compararía objetos).
    if (liviano.cadenaValida && hexABuffer(liviano.fingerprint).equals(aBuffer(guardado.fingerprint))) {
      return { tipo: 'liviana', nivel: 'ok', dominio };
    }

    // --- Verificación completa -----------------------------------------------
    // Nota: sitios grandes a veces sirven certificados distintos desde
    // servidores distintos, así que evaluamos con los datos de esta conexión.
    const certificado = await this.certs.obtenerCertificado(urlDe(dominio));
    const { nivel, motivos } = evaluarRiesgo(guardado, certificado);
    return { tipo: 'completa', nivel, motivos, certificado };
  }

  /**
   * Primera visita: chequeos del dominio + análisis completo del certificado.
   * Lo usa también UserPageService al guardar, para no confiar en el frontend.
   */
  async analizarPrimeraVisita(userId: string, urlODominio: string): Promise<ResultadoPrimeraVisita> {
    const dominio = normalizarDominio(urlODominio);
    const dominiosDelUsuario = await this.repo.listarDominios(userId);

    // Las dos cosas son independientes: las hacemos en paralelo.
    const [resultadoDominio, certificado] = await Promise.all([
      evaluarDominio(dominio, dominiosDelUsuario),
      this.certs.obtenerCertificado(urlDe(dominio)),
    ]);
    const resultadoCert = evaluarCertificadoNuevo(certificado);

    return {
      tipo: 'sin_registro',
      nivel: peorNivel(resultadoDominio.nivel, resultadoCert.nivel),
      motivos: [...resultadoDominio.motivos, ...resultadoCert.motivos],
      certificado,
    };
  }
}

/**
 * Riesgo de un certificado que todavía no tenemos con qué comparar.
 *   blocked: cadena inválida o vencido (el navegador también lo rechazaría)
 *   high:    sin SCT, o crt.sh confirma que no está en CT
 *   medium:  emitido hace menos de una semana
 * ctRegistrado === null ("crt.sh no respondió") no suma riesgo.
 */
export function evaluarCertificadoNuevo(cert: CertificadoInfoDto): { nivel: RiskLevel; motivos: string[] } {
  if (!cert.cadenaValida) {
    return { nivel: 'blocked', motivos: [`Cadena de certificados inválida: ${cert.motivo ?? 'sin detalle'}`] };
  }
  if (new Date(cert.notAfter).getTime() < Date.now()) {
    return { nivel: 'blocked', motivos: ['El certificado está vencido'] };
  }

  let nivel: RiskLevel = 'ok';
  const motivos: string[] = [];
  if (cert.sctCount === 0) {
    nivel = 'high';
    motivos.push('El certificado no trae constancias de Certificate Transparency (SCT)');
  }
  if (cert.ctRegistrado === false) {
    nivel = 'high';
    motivos.push('El certificado no figura en los logs de CT');
  }
  const diasDeEmitido = (Date.now() - new Date(cert.notBefore).getTime()) / 86_400_000;
  if (diasDeEmitido < 7) {
    nivel = peorNivel(nivel, 'medium');
    motivos.push('Certificado emitido hace menos de una semana');
  }
  return { nivel, motivos };
}

/**
 * Calcula el nivel de riesgo cuando el fingerprint no coincide.
 * Es una regla simple y explicable para la tesis; ajustá los criterios a gusto.
 */
export function evaluarRiesgo(
  guardado: FingerprintGuardado,
  cert: CertificadoInfoDto,
): { nivel: RiskLevel; motivos: string[] } {
  // Cadena inválida: el navegador también lo rechazaría. Riesgo máximo.
  if (!cert.cadenaValida) {
    return { nivel: 'blocked', motivos: [`Cadena de certificados inválida: ${cert.motivo ?? 'sin detalle'}`] };
  }

  // Puede pasar que en la completa vuelva el certificado conocido
  // (ver la nota sobre servidores distintos).
  if (hexABuffer(cert.fingerprint).equals(aBuffer(guardado.fingerprint))) {
    return { nivel: 'ok', motivos: [] };
  }

  // Misma clave pública, certificado nuevo: renovación casi segura.
  if (hexABuffer(cert.spkiFingerprint).equals(aBuffer(guardado.spkiFingerprint))) {
    return { nivel: 'low', motivos: ['Certificado renovado con la misma clave pública (SPKI)'] };
  }

  // Cambió la clave. Juntamos señales que lo hacen más sospechoso.
  const motivos = ['Cambió la clave pública del sitio'];
  if (guardado.issuerOrg && cert.emisorOrg !== guardado.issuerOrg) {
    motivos.push(`Cambió la entidad emisora: ${guardado.issuerOrg} -> ${cert.emisorOrg ?? 'desconocida'}`);
  }
  if (cert.sctCount === 0) motivos.push('El certificado no trae constancias de Certificate Transparency (SCT)');
  if (cert.ctRegistrado === false) motivos.push('El certificado no figura en los logs de CT');
  if (cert.emisorVistoEnCt === false) motivos.push('Ese emisor nunca había emitido certificados para este dominio');
  // ctRegistrado === null significa "crt.sh no respondió": no suma riesgo.

  // Sin señales extra: clave nueva pero misma CA y registrado en CT. Puede
  // ser una renovación con clave nueva (muy común); se avisa sin alarmar.
  return { nivel: motivos.length === 1 ? 'medium' : 'high', motivos };
}
