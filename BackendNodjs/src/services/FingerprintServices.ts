// services/fingerprint.repositorio.ts
//
// Implementación de FingerprintRepositorio con TypeORM y TUS entidades.
// Es lo que VerificacionService usa para leer la base, sin saber de TypeORM.

import { AppDataSource } from '../config/data-source.js';
import { UserPage } from '../entities/User_Pages.js';
import { TrustedFingerprints, Status_fingerprint } from '../entities/Trusted_Fingesprints.js';
import type { FingerprintGuardado, FingerprintRepositorio } from './VerificacionService.js';

//Implementes FingerprintRepositorio dice qué métodos tiene que tener cualquier repositorio: buscarActivo y listarDominios, con esos parámetros y esos tipos de retorno. Como la clase pone implements FingerprintRepositorio, 
// TypeScript se queja si falta un método o si la firma no coincide
export class TypeOrmFingerprintRepositorio implements FingerprintRepositorio {
  private fingerprintRepository = AppDataSource.getRepository(TrustedFingerprints);
  private userPageRepository = AppDataSource.getRepository(UserPage);

  //define la forma de lo que sale de buscarActivo: fingerprint, spkiFingerprint e issuerOrg. Es el tipo de retorno, no de entrada.
  /** El fingerprint ACTIVE del par (usuario, dominio), o null si no lo guardó. */
  async buscarActivo(userId: string, dominio: string): Promise<FingerprintGuardado | null> {
    const fp = await this.fingerprintRepository.findOne({
      where: {
        Status: Status_fingerprint.ACTIVE,
        // Filtro anidado: TypeORM arma los JOIN TrustedFingerprints -> UserPage -> User/Pages.
        UserPage: { user: { id: userId }, page: { domain: dominio } },
      },
    });
    if (!fp) return null;

    return {
      fingerprint: fp.fingerprint,
      spkiFingerprint: fp.SPKI_fingerprint,
      issuerOrg: fp.emiso_organization ?? null,
    };
  }

  /** Los dominios que el usuario ya guardó. */
  async listarDominios(userId: string): Promise<string[]> {
    const userPages = await this.userPageRepository.find({
      where: { user: { id: userId } },
      relations: { page: true },
    });
    return userPages.map((up) => up.page.domain);
  }
}