import { Router } from 'express';

/**
 * Clase abstracta genérica para la definición de enrutadores en TypeScript.
 * @template TController Tipo del controlador asociado al enrutador.
 * @template TMiddleware Tipo opcional del middleware especializado.
 */
export abstract class BaseRouter<TController, TMiddleware = any> {
  public router: Router;
  public controller: TController;
  public middleware?: TMiddleware;

  constructor(
    TController: new () => TController,
    TMiddleware?: new () => TMiddleware
  ) {
    this.router = Router();//Crea un router-instacias de rutas
    this.controller = new TController();
    if (TMiddleware) {
      this.middleware = new TMiddleware();
    }
    this.routes(); // Ejecuta automáticamente la definición de rutas al instanciar
  }

  /**
   * Método abstracto obligatoria para que los enrutadores derivados
   * definan sus verbos HTTP (GET, POST, PUT, DELETE, etc.) y middlewares.
   */
  abstract routes(): void;
}

//abstract class → nadie crea un BaseRouter suelto.
//abstract routes() → todo router hijo (UserRouter, AuthRouter, PagesRouter) tiene que definir sus rutas.