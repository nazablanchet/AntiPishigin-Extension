import { BaseRouter } from './BaseRouter.js';
import { UserController } from '../controllers/UserController.js';
import { validationMiddleware } from '../middlewares/validation.middleware.js';
import { CreateUserDTO } from '../dtos/CreateUserDTO.js';
import { UpdateUserDTO } from '../dtos/UpdateUserDTO.js';
import { authenticateJWT, authorizeRoles, authorizeSelfOrRoles } from '../middlewares/auth.middleware.js';

export class UserRouter extends BaseRouter<UserController> {
  constructor() {
    // Pasa la clase UserController a la superclase BaseRouter
    super(UserController);
  }

  /**
   * Definición explícita de endpoints y middlewares para el recurso Usuarios
   */
  routes(): void {
    // Obtener todos los usuarios
    this.router.get(
      '/',
      authenticateJWT,
      authorizeRoles('admin'), // Solo usuarios con rol 'admin' pueden acceder
      this.controller.getAll
    );

    // Obtener un usuario por ID
    this.router.get(
      '/:id',
      authenticateJWT,
      authorizeSelfOrRoles('admin'),
      this.controller.UsuarioEspecifico
    );

    // Crear un nuevo usuario (con validación de CreateUserDTO)
    this.router.post(
      '/',
      validationMiddleware(CreateUserDTO),
      this.controller.CreacionUsuario
    );

    // Actualizar un usuario parcialmente (con validación opcional de UpdateUserDTO)
    this.router.patch(
      '/:id',
      authenticateJWT,
      authorizeSelfOrRoles('admin'),
      validationMiddleware(UpdateUserDTO, true),
      this.controller.ActualizacionUsuario
    );

    // Eliminar (Soft Delete) un usuario por ID
    this.router.delete(
      '/:id',
      authenticateJWT,
      authorizeSelfOrRoles('admin'),
      this.controller.EliminacionUsuario
    );
  }
}