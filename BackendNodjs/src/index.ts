import 'reflect-metadata';
import express from 'express';
import { ENV } from './config/enviroments.js';
import { AppDataSource } from './config/data-source.js';
import apiRouter from './routes/index.js';
import { errorMiddleware } from './middlewares/error.middleware.js';
import cors from 'cors';

const app = express();

// Middlewares globales de parsing
app.use(express.json());

// Registro de las rutas de la API bajo el prefijo /api/v1
app.use('/api/v1', apiRouter);

// Configuración de CORS para permitir solicitudes desde el frontend
app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true,
}));

// Manejo de rutas inexistentes (404 Not Found)
app.use('*splat', (req, res, next) => {
  res.status(404).json({
    status: 'fail',
    message: `No se encontró la ruta ${req.originalUrl} en este servidor.`
  });
});

// !!! REGISTRO DEL MIDDLEWARE GLOBAL DE ERRORES !!!
// Debe ser el último middleware cargado en Express
app.use(errorMiddleware);

// Inicialización de Base de Datos y Servidor
AppDataSource.initialize()
  .then(() => {
    console.log('🔌 Conexión con SQL Server establecida con éxito mediante TypeORM.');

    app.listen(ENV.PORT, () => {
      console.log(`🚀 Servidor corriendo de forma segura en: http://localhost:${ENV.PORT}`);
    });
  })
  .catch((error) => {
    console.error('❌ Error crítico al conectar a SQL Server:', error);
  });