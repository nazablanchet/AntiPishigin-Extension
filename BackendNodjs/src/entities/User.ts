import { Entity, Column, OneToMany } from 'typeorm';
import { BaseEntity } from './BaseEntities.js';
import  { UserPage } from './User_Pages.js';
import  { VerificationEvents } from './Verification_events.js';

export enum UserRole {
  ADMIN = 'admin',
  USER = 'user',
  MODERATOR = 'moderator'
}

@Entity({ name: 'users' }) // Define el nombre físico de la tabla en SQL Server
export class User extends BaseEntity {

  @Column({
    type: 'nvarchar',
    length: 100,
    name: 'first_name',
    nullable: false
  })
  firstName!: string;

  @Column({
    type: 'nvarchar',
    length: 100,
    name: 'last_name',
    nullable: false
  })
  lastName!: string;

  @Column({
    type: 'varchar', // varchar es suficiente para correos electrónicos (caracteres ASCII estándar)
    length: 150,
    unique: true,
    nullable: false
  })
  email!: string;

  @Column({
    type: 'varchar',
    length: 255,
    nullable: false,
    select: false // Evita que la contraseña se incluya por defecto en las consultas SELECT automáticas
  })
  password!: string;

  @Column({
    type: 'nvarchar',
    length: 20,
    enum: UserRole,
    default: UserRole.USER
  })
  role!: UserRole;

  @Column({
    type: 'bit', // SQL Server utiliza el tipo 'bit' para almacenar valores booleanos (0 o 1)
    default: true,
    name: 'is_active'
  })
  isActive!: boolean;

  // Método helper (comportamiento OOP) para obtener el nombre completo
  getFullName(): string {
    return `${this.firstName} ${this.lastName}`;
  }

  // Relación uno a muchos con la tabla intermedia
  @OneToMany(() => UserPage, (userPage) => userPage.user)
  userPages!: UserPage[];

  @OneToMany(() => VerificationEvents, (verificationEvent) => verificationEvent.user)
  verificationEvents!: VerificationEvents[];

}