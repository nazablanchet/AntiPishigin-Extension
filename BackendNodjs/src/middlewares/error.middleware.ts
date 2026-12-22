import type { Request, Response, NextFunction, ErrorRequestHandler } from 'express';
import { QueryFailedError } from 'typeorm';
import { AppError } from '../errors/AppError.js';
import { ENV } from '../config/enviroments.js'; // Configuración de entorno tipada
import type {MssqlDriverError} from '../types/error.interface.js'; // Tipado de errores nativos de SQL Server
/**
 * Formatea y envía el error detallado cuando estás en entorno de desarrollo.
 */
const sendErrorDev = (err: any, res: Response) => {
  res.status(err.statusCode || 500).json({
    status: err.status || 'error',
    message: err.message,
    error: err,
    stack: err.stack,
  });
};

/**
 * Envía una respuesta limpia y segura en entornos de producción.
 * Evita la fuga de información sensible de base de datos o servidor.
 */
const sendErrorProd = (err: any, res: Response) => {
  // 1. Errores operativos conocidos: se envían los detalles al cliente con total seguridad
  if (err.isOperational) {
    res.status(err.statusCode).json({
      status: err.status,
      message: err.message,
    });
  }
  // 2. Errores desconocidos o de programación: no se filtran detalles al cliente
  else {
    // Registramos el error de forma interna en consola o sistema de logs (ej. Winston, Datadog)
    console.error('💥 ERROR CRÍTICO NO OPERATIVO:', err);

    res.status(500).json({
      status: 'error',
      message: 'Algo salió muy mal en el servidor.',
    });
  }
};

/**
 * Adaptador para capturar errores nativos de SQL Server y TypeORM.
 */
const handleDBError = (err: QueryFailedError): AppError => {
  const driverError = err.driverError as MssqlDriverError | undefined;

  // Códigos de error nativos de Microsoft SQL Server (MSSQL)
  if (driverError) {
    switch (driverError.number) {
      case 2627: // Violación de restricción UNIQUE (Llave única)
      case 2601: // Intento de insertar índice único duplicado
        // Extraemos un mensaje claro para el usuario
        return new AppError('El registro con ese dato único ya existe en el sistema.', 409);

      case 547: // Violación de llave foránea (FOREIGN KEY constraint)
        return new AppError('Operación inválida. Conflicto de relación de datos (llave foránea).', 409);

      case 8152: // El string o datos binarios serían truncados (tamaño excedido)
        return new AppError('Uno de los campos excede la longitud permitida en la base de datos.', 400);
    }
  }

  // Cualquier otro error de query genérico
  return new AppError('Error al ejecutar la consulta en la base de datos.', 500);
};

/**
 * Middleware Global de Errores de Express.
 * NOTA: Express requiere que la función tenga exactamente 4 parámetros para identificarla como manejadora de errores.
 */
export const errorMiddleware: ErrorRequestHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // Definimos valores por defecto por si el error no fue clasificado previamente
  err.statusCode = err.statusCode || 500;
  err.status = err.status || 'error';

  const nodeEnv = ENV.NODE_ENV || 'development';

  if (nodeEnv === 'development') {
    // En desarrollo, enviamos la base de datos y la pila completa para corregir el bug rápido
    if (err instanceof QueryFailedError) {
      const dbError = handleDBError(err);
      sendErrorDev(dbError, res);
    } else {
      sendErrorDev(err, res);
    }
  } else {
    // En producción, manejamos los errores críticamente para no exponer tu SQL Server
    let errorCopy = { ...err };
    errorCopy.message = err.message;
    errorCopy.stack = err.stack;

    if (err instanceof QueryFailedError) {
      errorCopy = handleDBError(err);
    }

    sendErrorProd(errorCopy, res);
  }
};