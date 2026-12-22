import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/** Body de POST /verificaciones/visita y /verificaciones/analizar. */
export class VerificarUrlDTO {
  // class-validator corre estas reglas de abajo hacia arriba:
  // primero IsNotEmpty, así un campo vacío da "obligatorio" y no "demasiado larga".
  @MaxLength(2048, { message: 'La URL es demasiado larga' })
  @IsString()
  @IsNotEmpty({ message: 'La URL es obligatoria' })
  url!: string;
}
