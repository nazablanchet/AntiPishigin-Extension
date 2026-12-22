import "reflect-metadata";
import { DataSource } from "typeorm";
import * as dotenv from "dotenv";
import { User } from '../entities/User.js'
import { Pages } from '../entities/Pages.js'
import { UserPage } from '../entities/User_Pages.js'
import { TrustedFingerprints } from '../entities/Trusted_Fingesprints.js'
import { VerificationEvents } from '../entities/Verification_events.js'


dotenv.config();

export const AppDataSource = new DataSource({
    type: "mssql",
    host: process.env.DB_HOST || "localhost",
    port: parseInt(process.env.DB_PORT || "1433"),
    username: process.env.DB_USER || "sa",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "",
    synchronize: process.env.NODE_ENV === "development", // ¡No usar true en producción!
    logging: process.env.NODE_ENV === "development",
    entities: [User, Pages, UserPage, TrustedFingerprints, VerificationEvents], // Entidades registradas manualmente
    migrations: [import.meta.dirname + "/../migrations/**/*.ts"],
    subscribers: [],
    extra: {
        trustServerCertificate: true, // Requerido para conexiones locales/desarrollo sin certificados SSL firmados
    }
});