import { BaseRouter } from './BaseRouter.js';
import { PagesController } from '../controllers/PagesController.js';
import { validationMiddleware } from '../middlewares/validation.middleware.js';
import { CreatePageDTO } from '../dtos/CreatePageDTO.js';
import { authenticateJWT, authorizeRoles, authorizeSelfOrRoles } from '../middlewares/auth.middleware.js';

export class PagesRouter extends BaseRouter<PagesController> {
  constructor() {
    // Pasa la clase PagesController a la superclase BaseRouter
    super(PagesController);
  }

  /**
   * Definición explícita de endpoints y middlewares para el recurso Usuarios
   */
  routes(): void {
    // Obtener todas las paginas    
    this.router.get(
      '/',
      authenticateJWT,
      authorizeRoles('admin'), // Solo usuarios con rol 'admin' pueden acceder
      (req, res, next) => this.controller.getAllPages(req, res, next)
    );

    // Obtener una pagina por ID
    this.router.get(
      '/:id',
      authenticateJWT,
      authorizeSelfOrRoles('admin'),
      (req, res, next) => this.controller.getPageById(req, res, next)
    );

    // Crear una nueva pagina (con validación de CreatePageDTO)
    this.router.post(
      '/',
      validationMiddleware(CreatePageDTO),
      (req, res, next) => this.controller.findOrCreateDomain(req, res, next)
    );

   
    // Eliminar (Soft Delete) una pagina por ID
    this.router.delete(
      '/:id',
      authenticateJWT,
      authorizeSelfOrRoles('admin'),
      (req, res, next) => this.controller.DeleteDomainById(req, res, next)
    );
  }
}