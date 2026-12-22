import type { Request, Response, NextFunction } from 'express';
import { BaseController } from './BaseController.js';
import { UserService } from '../services/UserService.js';
import { CreateUserDTO } from '../dtos/CreateUserDTO.js';
import { UpdateUserDTO } from '../dtos/UpdateUserDTO.js';

export class UserController extends BaseController {
  private userService: UserService;

  constructor() {
    super();
    this.userService = new UserService();
  }

  /**
   * Obtiene la lista completa de usuarios
   */
  getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const users = await this.userService.findAll();
      this.sendSuccess(res, users, 'Usuarios recuperados correctamente');
    } catch (error) {
      next(error); // Delega el error al middleware global de excepciones
    }
  }

  /**
   * Obtiene un usuario específico por su ID (UUID)
   */
  UsuarioEspecifico = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;

      if (typeof id !== 'string') {
        this.sendError(res, 400, 'ID de usuario inválido');
        return;
      }

      const user = await this.userService.findById(id);

      if (!user) {
        this.sendError(res, 404, `Usuario con ID ${id} no encontrado`);
        return;
      }

      this.sendSuccess(res, user, 'Usuario recuperado correctamente');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Crea un nuevo usuario en SQL Server
   */
  CreacionUsuario = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // req.body ya ha sido validado y es de tipo CreateUserDTO
      const userData: CreateUserDTO = req.body;
      const newUser = await this.userService.createUser(userData);

      this.sendCreated(res, newUser, 'Usuario registrado con éxito');
    } catch (error: any) {
      next(error);
    }
  }

  /**
   * Actualiza los datos de un usuario
   */
  ActualizacionUsuario = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;

      if (typeof id !== 'string') {
        this.sendError(res, 400, 'ID de usuario inválido');
        return;
      }

      const userData: UpdateUserDTO = req.body;

      const updatedUser = await this.userService.updateUser(id, userData);

      if (!updatedUser) {
        this.sendError(res, 404, `Usuario con ID ${id} no encontrado`);
        return;
      }

      this.sendSuccess(res, updatedUser, 'Usuario actualizado correctamente');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Desactiva lógicamente un usuario (Soft Delete o Cambio de Estado)
   */
  EliminacionUsuario = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;

      if (typeof id !== 'string') {
        this.sendError(res, 400, 'ID de usuario inválido');
        return;
      }

      const success = await this.userService.softDeleteUser(id);

      if (!success) {
        this.sendError(res, 404, `Usuario con ID ${id} no encontrado`);
        return;
      }

      this.sendNoContent(res); // 204 No Content es la respuesta estándar de borrado exitoso
    } catch (error) {
      next(error);
    }
  }
}
