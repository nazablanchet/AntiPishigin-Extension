import type { Request, Response, NextFunction } from 'express';
import { BaseController } from './BaseController.js';
import { AuthService } from '../services/AuthService.js';

export class AuthController extends BaseController {
  private authService = new AuthService();

 login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.authService.login(req.body);
      this.sendSuccess(res, result, 'Login successful');
    } catch (error) {
      next(error);
    }
  }
}