// services/certificate.client.ts
//
// Cliente HTTP del microservicio Python de certificados.
//
// El backend Node NUNCA se conecta por TLS a los sitios de los usuarios: le
// pide todo al servicio Python, que es el único que tiene la protección SSRF.
// Así la seguridad queda en un solo lugar.
//
// Requiere Node 18 o superior (fetch y AbortSignal.timeout vienen incluidos).
//
// Variables de entorno (.env del backend):
//   CERT_SERVICE_URL=http://127.0.0.1:8000
//   CERT_SERVICE_API_KEY=la-misma-clave-que-en-el-servicio-python

import type { CertificadoInfoDto, FingerprintInfoDto } from '../dtos/CertificadoClientDTO.js';
import { AppError } from '../errors/AppError.js';
import { DestinoNoPermitidoError, NoAutorizadoError, ServicioNoDisponibleError, SitioNoRespondeError } from '../errors/CertifacteClientError.js';
// ---------------------------------------------------------------------------
// Errores: heredan de tu AppError, así el middleware de errores que ya tenés
// los maneja solo (statusCode, status 'fail'/'error', isOperational).
// ---------------------------------------------------------------------------
//
// Ojo con los dos códigos distintos:
//   - statusCode (de AppError): lo que TU backend le responde al frontend.
//   - codigoServicio: lo que respondió el servicio Python (para los logs).
// Casi siempre coinciden, salvo el 401: si Python nos rechaza la API key, el
// usuario no hizo nada mal; es un error de configuración nuestro -> 500.

// ---------------------------------------------------------------------------
// Cliente
// ---------------------------------------------------------------------------
//Interface describe lo que el cliente recibe cuando lo creas
export interface CertificateClientOptions {
  baseUrl: string;               // ej. http://127.0.0.1:8000 (sin barra final)
  apiKey: string;
  timeoutLivianaMs?: number;     // /fingerprint: solo una conexión TLS
  timeoutCompletaMs?: number;    // /certificado: TLS + crt.sh (que es lento)
}

const HEX_SHA256 = /^[0-9a-f]{64}$/;

//lase guarda lo que el cliente usa ya procesado.
// En la interface los timeouts son opcionales pero en la class son number,si no vienen le dan un valor por defecto.
export class CertificateClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly timeoutLivianaMs: number;
  private readonly timeoutCompletaMs: number;

  //Private significa que solo se puede utilizar dentro de la clase, no desde afuera. Esto es útil para encapsular la lógica y evitar que se modifiquen accidentalmente los valores de estas propiedades desde fuera de la clase.
  //Readonly significa que una vez que se asigna un valor a estas propiedades, no se pueden cambiar. Esto garantiza que los valores de estas propiedades permanezcan constantes durante la vida útil de la instancia de la clase.
  //opts es el parametro del constructor, que es un objeto que contiene las opciones de configuración para la instancia de la clase CertificateClient. Este objeto debe tener las propiedades baseUrl y apiKey, y opcionalmente timeoutLivianaMs y timeoutCompletaMs.
  
  constructor(opts: CertificateClientOptions) {
    if (!opts.baseUrl || !opts.apiKey) {
      // Mejor fallar al arrancar que en la primera visita de un usuario.
      throw new Error('CertificateClient: faltan baseUrl o apiKey');
    }
    this.baseUrl = opts.baseUrl.replace(/\/+$/, '');
    this.apiKey = opts.apiKey;
    this.timeoutLivianaMs = opts.timeoutLivianaMs ?? 10_000;
    // crt.sh tiene timeout de 15 s y un reintento: puede tardar más de 30 s.
    this.timeoutCompletaMs = opts.timeoutCompletaMs ?? 45_000;
  }

  /** Crea el cliente leyendo las variables de entorno. */
  static desdeEnv(): CertificateClient {
    return new CertificateClient({
      baseUrl: process.env.CERT_SERVICE_URL ?? '',
      apiKey: process.env.CERT_SERVICE_API_KEY ?? '',
    });
  }

  /** Verificación LIVIANA: solo el SHA-256 y si la cadena es válida. Sin crt.sh. */
  async obtenerFingerprint(url: string): Promise<FingerprintInfoDto> {
    const data = await this.get<FingerprintInfoDto>('/fingerprint', { url }, this.timeoutLivianaMs);
    this.validarHash(data.fingerprint, 'fingerprint');
    return data;
  }

  /** Verificación COMPLETA: todos los datos + Certificate Transparency
   *  (ctRegistrado y emisorVistoEnCt, de una consulta al historial en crt.sh). */
  async obtenerCertificado(url: string): Promise<CertificadoInfoDto> {
    const data = await this.get<CertificadoInfoDto>('/certificado', { url }, this.timeoutCompletaMs);
    this.validarHash(data.fingerprint, 'fingerprint');
    this.validarHash(data.spkiFingerprint, 'spkiFingerprint');
    return data;
  }

  // -------------------------------------------------------------------------
  // Internos
  // -------------------------------------------------------------------------

  /** Hace el GET, aplica el timeout y traduce cada status a su error. */
  private async get<T>(ruta: string, params: Record<string, string>, timeoutMs: number): Promise<T> {
    // URLSearchParams codifica la URL del usuario (con sus ?, & y #) para
    // que viaje entera como un solo parámetro.
    const endpoint = `${this.baseUrl}${ruta}?${new URLSearchParams(params)}`;

    let res: Response;
    try {
      res = await fetch(endpoint, {
        headers: { 'x-api-key': this.apiKey, accept: 'application/json' },
        // Corta la espera si el servicio no responde a tiempo.
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      // fetch solo lanza si NO hubo respuesta: timeout, servicio apagado, DNS...
      if (err instanceof Error && err.name === 'TimeoutError') {
        throw new ServicioNoDisponibleError(`El servicio de certificados no respondió en ${timeoutMs} ms`);
      }
      throw new ServicioNoDisponibleError(`No se pudo contactar al servicio de certificados: ${String(err)}`);
    }

    if (res.ok) {
      try {
        return (await res.json()) as T;
      } catch {
        throw new ServicioNoDisponibleError('El servicio de certificados devolvió un JSON inválido', res.status);
      }
    }

    // FastAPI devuelve los errores como { "detail": "mensaje" }.
    const detalle = await this.leerDetalle(res);
    switch (res.status) {
      case 400:
        throw new DestinoNoPermitidoError(detalle);
      case 401:
        throw new NoAutorizadoError('API key rechazada por el servicio de certificados (revisá CERT_SERVICE_API_KEY)');
      case 502:
        throw new SitioNoRespondeError(detalle);
      default:
        // 422 (parámetro inválido), 500, etc.
        throw new ServicioNoDisponibleError(`Error ${res.status} del servicio de certificados: ${detalle}`, res.status);
    }
  }

  private async leerDetalle(res: Response): Promise<string> {
    try {
      const body = (await res.json()) as { detail?: unknown };
      if (typeof body.detail === 'string') return body.detail;
      return JSON.stringify(body.detail ?? body); // 422 trae una lista de errores
    } catch {
      return res.statusText || 'sin detalle';
    }
  }

  /** Si el contrato se rompe (ej. vuelve el viejo "FingerSprint"), mejor
   *  enterarse acá que guardar basura en la base. */
  private validarHash(valor: unknown, campo: string): void {
    if (typeof valor !== 'string' || !HEX_SHA256.test(valor)) {
      throw new ServicioNoDisponibleError(`Respuesta inválida del servicio: "${campo}" no es un SHA-256 hex`);
    }
  }
}

/** Convierte el hex del servicio al Buffer de 32 bytes que va en la columna BYTEA. */
export function hexABuffer(hex: string): Buffer {
  const buf = Buffer.from(hex, 'hex');
  if (buf.length !== 32) throw new Error('Se esperaba un SHA-256 de 32 bytes');
  return buf;
}
