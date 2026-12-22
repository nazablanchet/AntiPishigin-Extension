// Saca el id del usuario logueado. Supone que authenticateJWT deja el payload
// del token en req.user con un campo id. Si usa otro nombre (req.user.sub,
// req.user.userId, res.locals.user...), cambiá solo esta función.

import type { Request } from 'express';
import { AppError } from '../errors/AppError.js';

export function userIdDe(req: Request): string {
  const id = req.user?.id;
  if (!id) throw new AppError('No autenticado', 401);
  return id;
}
