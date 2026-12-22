import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class CreateUserPageDTO {
  @IsNotEmpty({ message: 'el ID de la página es obligatorio' })
  pageId!: string;
  @IsNotEmpty({ message: 'el ID del usuario es obligatorio' })
  userId!: string;
}