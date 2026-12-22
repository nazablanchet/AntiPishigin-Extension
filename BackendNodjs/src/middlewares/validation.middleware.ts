import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';

/**
 * Middleware genérico para validar el cuerpo de la petición (req.body) contra un DTO específico.
 * @param dtoClass La clase del DTO que se utilizará para la validación.
 * @param skipMissingProperties Si se deben omitir las propiedades faltantes (útil para peticiones PATCH/Update).
 */
export function validationMiddleware<T extends object>(
  dtoClass: new () => T,
  skipMissingProperties = false
): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    // 1. Transformar el JSON plano del req.body en una instancia de la clase DTO
    const dtoInstance = plainToInstance(dtoClass, req.body);

    // 2. Ejecutar la validación
    const errors: ValidationError[] = await validate(dtoInstance, {
      skipMissingProperties,
      whitelist: true, // Elimina automáticamente propiedades del JSON que no estén definidas en el DTO
      forbidNonWhitelisted: true, // Lanza error si se envían propiedades no definidas en el DTO (seguridad adicional)
    });

    // 3. Si existen errores de validación, responder inmediatamente con un código 400 Bad Request
    if (errors.length > 0) {
      const formattedErrors = errors.map((error: ValidationError) => ({
        property: error.property,
        constraints: error.constraints ? Object.values(error.constraints) : [],
      }));

      res.status(400).json({
        status: 'Fail',
        message: 'Validation failed',
        errors: formattedErrors,
      });
      return;
    }

    // 4. Si la validación es correcta, sobreescribir req.body con la instancia limpia (whitelisted)
    req.body = dtoInstance;
    next();
  };
}