// routes/verificacion.routes.ts
import { Router } from 'express';
import { VerificacionController } from '../controllers/VerificacionController.js';
// Cambiá esta importación por tu middleware de autenticación real.
import { authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware.js';
import { BaseRouter } from './BaseRouter.js';

export class VerificacionRouter extends BaseRouter<VerificacionController> {
  constructor() {
    // Pasa la clase VerificacionController a la superclase BaseRouter
    super(VerificacionController);
  }

  
  routes(): void {
   

    this.router.post(
      '/visita',
      authenticateJWT,
      this.controller.verificarVisita
    );

    this.router.post(
      '/analizar',
      authenticateJWT,
      this.controller.analizarPrimeraVisita
    );
  }
}