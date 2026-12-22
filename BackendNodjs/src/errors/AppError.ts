export class AppError extends Error {
  public readonly statusCode: number;
  public readonly status: string;
  public readonly isOperational: boolean;

  constructor(message: string, statusCode: number) {
    super(message);

    this.statusCode = statusCode;
    // Los códigos 4xx representan fallas del cliente ('fail'), los 5xx fallas del servidor ('error')
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';

    // Identifica este error como operativo (predecible) en lugar de un fallo del sistema o bug de código
    this.isOperational = true;

    // Captura la traza de la pila para depuración interna
    Error.captureStackTrace(this, this.constructor);
  }
}