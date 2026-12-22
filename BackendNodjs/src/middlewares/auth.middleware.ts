import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AppError } from '../errors/AppError.js';

export interface JwtPayloadCustom {
  id: string;
  email: string;
  role: string;
}

export const authenticateJWT = (req: Request, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError('Token de autenticación no proporcionado', 401);
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    throw new AppError('Token de autenticación no proporcionado', 401);
  }

  const jwtSecret = process.env.JWT_SECRET || 'mi_clave_secreta_super_segura';

  let decoded: string | jwt.JwtPayload;
  try {
    decoded = jwt.verify(token, jwtSecret);
  } catch {
    throw new AppError('Token inválido o expirado', 401);
  }

  if (typeof decoded === 'string') {
    throw new AppError('Formato de token inválido', 401);
  }
  

  req.user = decoded as JwtPayloadCustom;
  next();
};

export const authorizeRoles = (...roles: string[]) =>
  (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new AppError('No tenés permisos para esta acción', 403);
    }
    next();
  };

export const authorizeSelfOrRoles = (...roles: string[]) =>
  (req: Request, res: Response, next: NextFunction): void => {
    const isOwner = req.user?.id === req.params.id;
    const hasRole = !!req.user && roles.includes(req.user.role);

    if (!isOwner && !hasRole) {
      throw new AppError('No tenés permisos para esta acción', 403);
    }
    next();
  };