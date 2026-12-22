// controllers/UserPageController.ts
import type { Request, Response, NextFunction } from 'express';
import { BaseController } from './BaseController.js';
import { SaveDomainDTO } from '../dtos/SaveDomainDTO.js';
import { UserPageService } from '../services/UserPageService.js';
import { userIdDe } from '../utils/userIdDe.js';

export class UserPageController extends BaseController {
  private userPageService: UserPageService;

  constructor() {
    super();
    this.userPageService = new UserPageService();
  }

  /** GET /user-pages — sitios guardados del usuario con sus fingerprints. */
  obtenerTodos = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const pages = await this.userPageService.getUserPages(userIdDe(req));
      this.sendSuccess(res, pages, 'Sitios recuperados correctamente');
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /user-pages  body: { domain, aceptarRiesgo? }
   * Los 409 (riesgo alto, falta aceptarRiesgo) y 422 (bloqueado) los lanza
   * el service como AppError y los responde tu errorMiddleware.
   */
  guardar = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const datos: SaveDomainDTO = req.body;
      const userPage = await this.userPageService.saveUserDomain(userIdDe(req), datos);
      this.sendCreated(res, userPage, 'Sitio guardado con éxito');
    } catch (error) {
      next(error);
    }
  };
}