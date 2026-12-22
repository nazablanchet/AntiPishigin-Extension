import { Entity, Column, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { BaseEntity } from './BaseEntities.js';
import { User } from './User.js';
import { Pages } from './Pages.js';
import { TrustedFingerprints } from './Trusted_Fingesprints.js';
import  { VerificationEvents } from './Verification_events.js';

// Enum que representa los valores permitidos en la base de datos
export enum PagePermission {
  READ = 'read',     // Solo consulta de la página
  WRITE = 'write',   // Crear y modificar contenido propio
  DELETE = 'delete', // Eliminar contenido propio
  ADMIN = 'admin'    // Control total sobre la página
}

@Entity({ name: 'user_pages' })
export class UserPage extends BaseEntity {

  // Clave Foránea a la tabla 'users'
  @ManyToOne(() => User, (user) => user.userPages, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  // Clave Foránea a la tabla 'pages'
  @ManyToOne(() => Pages, (page) => page.userPages, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'page_id' })
  page!: Pages;

  // Definición de la columna permission en SQL Server
  @Column({
    type: 'nvarchar',
    length: 20,
    enum: PagePermission,
    default: PagePermission.READ,
    comment: 'Nivel de permiso que el usuario posee en la página (read, write, delete, admin)'
  })
  permission!: PagePermission;
  
  // Relación uno a muchos con la tabla intermedia
  @OneToMany(() => TrustedFingerprints, (trustedFingerprint) => trustedFingerprint.UserPage)
  trustedFingerprints!: TrustedFingerprints[];

  // Relación uno a muchos con la tabla intermedia
  @OneToMany(() => VerificationEvents, (verificationEvent) => verificationEvent.UserPage)
  verificationEvents!: VerificationEvents[];
}