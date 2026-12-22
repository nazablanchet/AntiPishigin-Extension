import {AppError} from './AppError.js';

/** Clase base de todos los errores del servicio de certificados. */
export class CertServiceError extends AppError {
  constructor(
    message: string,
    statusCode: number,
    public readonly codigoServicio?: number,
  ) {
    super(message, statusCode);
    this.name = new.target.name; // para que el log muestre la subclase real
  }
}

/** URL inválida, no https, o dominio que apunta a una IP interna (Python: 400).
 *  Es culpa del pedido del usuario -> 400 'fail'. */
export class DestinoNoPermitidoError extends CertServiceError {
  constructor(message: string) {
    super(message, 400, 400);
  }
}

/** Python rechazó la API key (401). Es un error de CONFIGURACIÓN nuestro,
 *  no del usuario -> 500 'error'. */
export class NoAutorizadoError extends CertServiceError {
  constructor(message: string) {
    super(message, 500, 401);
  }
}

/** El sitio que se quiso analizar no respondió: caído, timeout, etc. (Python: 502). */
export class SitioNoRespondeError extends CertServiceError {
  constructor(message: string) {
    super(message, 502, 502);
  }
}

/** El servicio Python no respondió, tardó demasiado o devolvió algo inesperado -> 503. */
export class ServicioNoDisponibleError extends CertServiceError {
  constructor(message: string, codigoServicio?: number) {
    super(message, 503, codigoServicio);
  }
}
