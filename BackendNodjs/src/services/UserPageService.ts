import { AppDataSource } from '../config/data-source.js';
import { UserPage } from '../entities/User_Pages.js';
import { Pages } from '../entities/Pages.js';
import { User } from '../entities/User.js';
import { TrustedFingerprints, Status_fingerprint } from '../entities/Trusted_Fingesprints.js';
import { AppError } from '../errors/AppError.js';
import { SaveDomainDTO } from '../dtos/SaveDomainDTO.js';
import { CertificateClient } from './CertificateClient.js';
import { TypeOrmFingerprintRepositorio } from './FingerprintServices.js';
import { VerificacionService } from './VerificacionService.js';

/** Compara un hash guardado (Buffer o texto hex) con el hex del servicio. */
function mismoHash(guardado: Buffer | string, hex: string): boolean {
  const texto = Buffer.isBuffer(guardado) ? guardado.toString('hex') : guardado.replace(/:/g, '').toLowerCase();
  return texto === hex;
}

export class UserPageService {
  private userPageRepository = AppDataSource.getRepository(UserPage);
  private pageRepository = AppDataSource.getRepository(Pages);

  constructor(
    // Se puede pasar otro en los tests; por defecto usa el servicio Python real.
    private readonly verificacion = new VerificacionService(
      CertificateClient.desdeEnv(),
      new TypeOrmFingerprintRepositorio(),
    ),
  ) {}

  async getUserPages(userId: string): Promise<UserPage[]> {
    return await this.userPageRepository.find({
      where: { user: { id: userId } },
      relations: { page: true, trustedFingerprints: true },
    });
  }

  async linkPageToUser(userId: string, pageId: string): Promise<UserPage> {
    const page = await this.pageRepository.findOne({ where: { id: pageId } });
    if (!page) {
      throw new AppError('El dominio no existe', 404);
    }

    const existingLink = await this.userPageRepository.findOne({
      where: { user: { id: userId }, page: { id: pageId } },
    });

    if (existingLink) {
      return existingLink;
    }

    const newUserPage = this.userPageRepository.create({
      user: { id: userId } as User,
      page: page,
    });

    return await this.userPageRepository.save(newUserPage);
  }

  /**
   * Guarda un dominio para el usuario con el certificado que el sitio presenta AHORA.
   *
   * 1. Analiza el sitio en el backend (chequeos de dominio + /certificado).
   * 2. Si el nivel es 'blocked' no lo guarda. Si es 'high', solo con aceptarRiesgo.
   * 3. En una transacción: crea Pages y User_Pages si hacen falta, pasa el
   *    fingerprint ACTIVE anterior a RETIRED y guarda el nuevo como ACTIVE.
   *    Así queda el historial de certificados en vez de pisarlo.
   */
  async saveUserDomain(userId: string, dto: SaveDomainDTO): Promise<UserPage> {
    // --- 1. Análisis (fuera de la transacción: tarda varios segundos) -------
    const analisis = await this.verificacion.analizarPrimeraVisita(userId, dto.domain);
    const cert = analisis.certificado;

    // --- 2. Reglas -------------------------------------------------------------
    if (analisis.nivel === 'blocked') {
      throw new AppError(`No se puede guardar este sitio: ${analisis.motivos.join('. ')}`, 422);
    }
    if (analisis.nivel === 'high' && !dto.aceptarRiesgo) {
      throw new AppError(
        `El sitio tiene alertas de riesgo: ${analisis.motivos.join('. ')}. ` +
          'Para guardarlo igual, reenviá el pedido con aceptarRiesgo: true',
        409,
      );
    }

    // El dominio que se guarda es el que analizó Python (minúsculas, punycode).
    const domain = cert.dominio;

    // --- 3. Guardado: todo o nada ---------------------------------------------
    return await AppDataSource.transaction(async (manager) => {
      const pageRepo = manager.getRepository(Pages);
      const userPageRepo = manager.getRepository(UserPage);
      const fpRepo = manager.getRepository(TrustedFingerprints);

      // 3a. Buscar o crear el dominio en 'Pages'
      let page = await pageRepo.findOne({ where: { domain } });
      if (!page) {
        page = await pageRepo.save(pageRepo.create({ domain }));
      }

      // 3b. Buscar o crear la relación en 'User_Pages'
      let userPage = await userPageRepo.findOne({
        where: { user: { id: userId }, page: { id: page.id } },
      });
      if (!userPage) {
        userPage = await userPageRepo.save(
          userPageRepo.create({ user: { id: userId } as User, page }),
        );
      }

      // 3c. ¿Ya hay un fingerprint ACTIVE? Si es el mismo certificado, no hay nada que hacer.
      const activo = await fpRepo.findOne({
        where: { UserPage: { id: userPage.id }, Status: Status_fingerprint.ACTIVE },
      });
      if (activo && mismoHash(activo.fingerprint, cert.fingerprint)) {
        return userPage;
      }

      // 3d. El anterior pasa a RETIRED (queda en el historial).
      if (activo) {
        activo.Status = Status_fingerprint.RETIRED;
        await fpRepo.save(activo);
      }

      // 3e. ¿Este certificado ya estuvo guardado antes (RETIRED)? Se reactiva,
      //     porque la base no admite dos filas con el mismo fingerprint por par.
      const anteriores = await fpRepo.find({ where: { UserPage: { id: userPage.id } } });
      const yaConocido = anteriores.find((f) => mismoHash(f.fingerprint, cert.fingerprint));

      // Partial<TrustedFingerprints>: TypeScript valida que cada nombre de
      // campo exista en tu entidad (por eso no hace falta asignar uno por uno).
      const datos: Partial<TrustedFingerprints> = {
        fingerprint: cert.fingerprint,
        SPKI_fingerprint: cert.spkiFingerprint,
        emisor: cert.emisor,
        emiso_organization: cert.emisorOrg,
        Fecha_emision: new Date(cert.notBefore),
        Fecha_expiracion: new Date(cert.notAfter),
        Sans: JSON.stringify(cert.sans),
        chain_validation: cert.cadenaValida,
        SCT: String(cert.sctCount),
        // '' = crt.sh no respondió (sin dato); 'true' / 'false' si respondió
        Ct_log: cert.ctRegistrado === null ? '' : String(cert.ctRegistrado),
        Status: Status_fingerprint.ACTIVE,
      };

      if (yaConocido) {
        Object.assign(yaConocido, datos);
        await fpRepo.save(yaConocido);
      } else {
        await fpRepo.save(fpRepo.create({ ...datos, UserPage: userPage }));
      }

      return userPage;
    });
  }
}
//relacion anidadas:
//   relations: {
//   page: true,
//   trustedFingerprints: true,
//   user: { verificationEvents: true }, // carga user y, dentro de user, sus verificationEvents
// },
