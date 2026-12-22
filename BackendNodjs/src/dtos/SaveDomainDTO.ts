import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Lo que manda el frontend para guardar un sitio.
 *
 *  NO trae fingerprint, SPKI, emisor, etc.: el backend los obtiene él mismo
 * del servicio Python, así un usuario no puede guardar un certificado falso.
 */
export class SaveDomainDTO {
  // Acepta la URL completa ("https://www.galicia.ar/personas") o el dominio
  // ("www.galicia.ar"). No uso @Matches con una regex de dominio porque la
  // normalización (minúsculas, punycode, validación) la hace
  // normalizarDominio() en dominio.service.ts, y así acepta también URLs y
  // dominios con tildes o ñ.
  @IsNotEmpty({ message: 'El dominio es obligatorio' })
  @IsString()
  @MaxLength(2048, { message: 'La URL es demasiado larga' })
  domain!: string;

  // true cuando el usuario vio las alertas de nivel 'high' y quiere guardarlo igual.
  @IsOptional()
  @IsBoolean({ message: 'aceptarRiesgo debe ser true o false' })
  aceptarRiesgo?: boolean;
}