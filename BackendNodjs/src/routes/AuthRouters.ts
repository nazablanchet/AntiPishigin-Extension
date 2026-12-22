import { BaseRouter } from './BaseRouter.js';
import { AuthController } from '../controllers/AuthController.js';
import { validationMiddleware } from '../middlewares/validation.middleware.js';
import { LoginDTO } from '../dtos/LoginUserDTO.js';

export class AuthRouter extends BaseRouter<AuthController> {
  constructor() {
    super(AuthController);// Le pasas la clase AuthController al constructor padre
  }

  routes(): void {
    // POST /api/v1/auth/login
    this.router.post(
      '/login',
      validationMiddleware(LoginDTO),
      this.controller.login
    );
  }
}