// controllers/VerificacionController.ts
import type { Request, Response, NextFunction } from 'express';
import { BaseController } from './BaseController.js';
import { SaveDomainDTO } from '../dtos/SaveDomainDTO.js';
import { VerificacionService } from '../services/VerificacionService.js';
import { userIdDe } from '../utils/userIdDe.js';
import { CertificateClient } from '../services/CertificateClient.js';
import { TypeOrmFingerprintRepositorio } from '../services/FingerprintServices.js';
import { VerificarUrlDTO } from '../dtos/VeridicarUrlDTO.js';


export class VerificacionController extends BaseController {
  private VerificacionService: VerificacionService;

  constructor() {
    super();
    this.VerificacionService = new VerificacionService(
        CertificateClient.desdeEnv(),
        new TypeOrmFingerprintRepositorio(),
    );
  }

  /**El constructor de VerificacionService pide dos dependencias (VerificacionService.ts:70-73):

    certs: CertificateClient, el cliente del servicio Python
    repo: FingerprintRepositorio, el acceso a la base de datos, en 
    UserPageService  no me lo pide porque esta opcional en la creacion*/
  
/**
   * POST /verificaciones/visita  body: { url }
   *   tipo 'liviana'      -> coincidió el fingerprint guardado (nivel 'ok')
   *   tipo 'completa'     -> no coincidió: nivel + motivos
   *   tipo 'sin_registro' -> el usuario no lo tiene guardado
   */
  verificarVisita = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // req.body ya fue validado por validationMiddleware(VerificarUrlDTO)
      const { url }: VerificarUrlDTO = req.body;
      const resultado = await this.VerificacionService.verificarVisita(userIdDe(req), url);
      this.sendSuccess(res, resultado, 'Verificación realizada');
    } catch (error) {
      next(error); // AppError / CertServiceError -> errorMiddleware
    }
  };

  analizarPrimeraVisita = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // req.body ya fue validado por validationMiddleware(VerificarUrlDTO)
      const { url }: VerificarUrlDTO = req.body;
      const resultado = await this.VerificacionService.analizarPrimeraVisita(userIdDe(req), url);
      this.sendSuccess(res, resultado, 'Análisis de primera visita realizado');
    } catch (error) {
      next(error); // AppError / CertServiceError -> errorMiddleware
    }
    };
}