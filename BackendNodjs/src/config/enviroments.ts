import * as dotenv from 'dotenv';
import * as path from 'path';
import { fileURLToPath } from 'url';

// Reconstruir __dirname, que no existe de forma nativa en ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Cargar archivo .env apuntando a la raíz del proyecto
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// Lista de variables críticas que DEBEN estar configuradas obligatoriamente
const REQUIRED_ENV_VARIABLES = [
  'DB_HOST',
  'DB_USER',
  'DB_PASSWORD',
  'DB_NAME',
];

// Validar variables críticas al instanciar el archivo (Fail-Fast)
for (const key of REQUIRED_ENV_VARIABLES) {
  if (!process.env[key]) {
    throw new Error(
      `⚠️ ERROR CRÍTICO DE CONFIGURACIÓN: La variable de entorno '${key}' es requerida pero no está definida en el archivo .env.`
    );
  }
}

// Exportar objeto tipado, seguro y centralizado
export const ENV = {
  NODE_ENV: (process.env.NODE_ENV || 'development').trim(),
  PORT: Number(process.env.PORT) || 3000,

  // Base de Datos SQL Server (Casteados y asertados de forma segura)
  DB_HOST: process.env.DB_HOST as string,
  DB_PORT: Number(process.env.DB_PORT) || 1433,
  DB_USER: process.env.DB_USER as string,
  DB_PASSWORD: process.env.DB_PASSWORD as string,
  DB_NAME: process.env.DB_NAME as string,

  // Seguridad
  JWT_SECRET: process.env.JWT_SECRET || 'fallback-super-secret-key-dev',
};