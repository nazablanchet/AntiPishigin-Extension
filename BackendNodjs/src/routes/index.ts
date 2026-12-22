import { Router } from 'express';
import { UserRouter } from './UserRouter.js';
import { AuthRouter } from './AuthRouters.js';
import { PagesRouter } from './PagesRouters.js';
import { VerificacionRouter } from './VerifiacionRouters.js';
import {UserPageRouter} from './UserPageRouters.js'; // Importación del router de UserPage

const  apiRouter: Router = Router();

// Instanciamos los enrutadores y exponemos su propiedad .router
const userRouter = new UserRouter();
const pagesRouter = new PagesRouter();
const authRouter = new AuthRouter();
const verificacionRouter = new VerificacionRouter()
const userPageRouter = new UserPageRouter(); // Instancia del router de UserPage

// Registro de prefijos de versión y recursos
apiRouter.use('/users', userRouter.router);
apiRouter.use('/pages', pagesRouter.router);
// apiRouter.use('/customers', new CustomerRouter().router);
apiRouter.use('/auth', authRouter.router);
apiRouter.use('/verificaciones', verificacionRouter.router);
apiRouter.use('/user-pages', userPageRouter.router); // Registro del router de UserPage con el prefijo '/user-pages'
export default apiRouter;