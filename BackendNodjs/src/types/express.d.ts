import type { JwtPayloadCustom } from '../middlewares/auth.middleware.js';

// Agrega la propiedad `user` al Request de Express (declaration merging)
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayloadCustom;
    }
  }
}

export {};
