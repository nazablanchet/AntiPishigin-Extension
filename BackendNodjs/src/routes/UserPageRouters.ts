// routes/UserPageRouter.ts
import { BaseRouter } from './BaseRouter.js';
import { UserPageController } from '../controllers/UserPageControllers.js';
import { validationMiddleware } from '../middlewares/validation.middleware.js';
import { SaveDomainDTO } from '../dtos/SaveDomainDTO.js';
import { authenticateJWT } from '../middlewares/auth.middleware.js';

export class UserPageRouter extends BaseRouter<UserPageController> {
  constructor() {
    super(UserPageController);
  }

  routes(): void {
    // Todas las rutas de este router requieren JWT
    this.router.use(authenticateJWT);

    // Sitios guardados del usuario logueado
    this.router.get('/', this.controller.obtenerTodos);

    // Analiza y guarda un sitio (201 guardado / 409 riesgo alto / 422 bloqueado)
    this.router.post('/', validationMiddleware(SaveDomainDTO), this.controller.guardar);
  }
}
