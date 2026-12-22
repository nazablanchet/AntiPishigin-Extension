import type { Response } from 'express';

export abstract class BaseController {

  /**
   * Envía una respuesta exitosa estándar (HTTP 200 OK)
   */
  public sendSuccess<T>(res: Response, data: T, message = 'Success'): Response {
    return res.status(200).json({
      status: 'Success',
      message,
      data,
    });
  }

  /**
   * Envía una respuesta de creación exitosa (HTTP 201 Created)
   */
  public sendCreated<T>(res: Response, data: T, message = 'Created successfully'): Response {
    return res.status(201).json({
      status: 'Success',
      message,
      data,
    });
  }

  /**
   * Envía una respuesta de contenido vacío (HTTP 204 No Content)
   */
  public sendNoContent(res: Response): Response {
    return res.status(204).send();
  }

  /**
   * Envía un error controlado personalizado o delega excepciones no manejadas
   */
  public sendError(res: Response, statusCode: number, message: string, errors?: any): Response {
    return res.status(statusCode).json({
      status: 'Fail',
      message,
      ...(errors && { errors }),
    });
  }
}