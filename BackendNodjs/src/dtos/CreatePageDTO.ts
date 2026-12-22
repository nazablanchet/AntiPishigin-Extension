import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class CreatePageDTO {
  @IsNotEmpty({ message: 'El dominio es obligatorio' })
  @IsString()
  
  domain!: string;
}