import type { Request, Response, NextFunction } from 'express';
import { BaseController } from './BaseController.js';
import { PageService } from '../services/PagesService.js';

export class PagesController extends BaseController {
  private pagesService = new PageService();

  async getAllPages(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.pagesService.getAllPages();
      this.sendSuccess(res, result, 'Pages retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async getPageById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
        
      const { id } = req.params;

      if (typeof id !== 'string') {
        this.sendError(res, 400, 'ID de pagina inválido');
        return;
      }  

      const result = await this.pagesService.getPageById(id);
      this.sendSuccess(res, result, 'Page retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async findOrCreateDomain(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.pagesService.findOrCreateDomain(req.body);
      this.sendSuccess(res, result, 'Domain found or created successfully');
    } catch (error) {
      next(error);
    }
  }

  async DeleteDomainById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;

      if (typeof id !== 'string') {
        this.sendError(res, 400, 'ID de pagina inválido');
        return;
      }

      const result = await this.pagesService.DeleteDomainById(id);
      this.sendSuccess(res, result, 'Domain deleted successfully');
    } catch (error) {
      next(error);
    }
  }
  
}