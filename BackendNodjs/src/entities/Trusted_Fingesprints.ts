import { Entity, Column, OneToMany, Check, BeforeUpdate, BeforeInsert ,ManyToOne, JoinColumn
} from 'typeorm';
import { BaseEntity } from './BaseEntities.js';
import { UserPage } from './User_Pages.js';

export enum Status_fingerprint {
  ACTIVE = 'active',
  RETIRED = 'retired',
  REVOKED = 'revoked'
}
@Entity({ name: 'trusted_fingerprints' })
export class TrustedFingerprints extends BaseEntity {

  // Clave Foránea a la tabla 'USER_PAGES'
    @ManyToOne(() => UserPage, (UserPage) => UserPage.trustedFingerprints, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'user_page_id' })
    UserPage!: UserPage;
  


  @Column({
    type: 'nvarchar',
    length: 100,
    name: 'fingerprint',
    nullable: false
  })
  fingerprint!: string;

  @Column({
    type: 'nvarchar',
    length: 100,
    name: 'SPKI_fingerprint',
    nullable: false
  })
  SPKI_fingerprint!: string;

  @Column({
    type: 'nvarchar',
    length: 'MAX',
    name: 'emisor',
    nullable: true
  })
  emisor!: string;

  @Column({
    type: 'datetime2',
    precision: 7,// debido al tipo de datos
    name: 'Fecha_emision',
    nullable: true
  })
  Fecha_emision!: Date;

  @Column({
    type: 'datetime2',
    precision: 7,
    name: 'Fecha_expiracion',
    nullable: true
  })
  Fecha_expiracion!: Date;

  @Column({
    type: 'nvarchar',
    length: 100,
    name: 'emiso_organization',
    nullable: false
  })
  emiso_organization!: string | null;

  @Column({
    type: 'nvarchar',
    length: 'MAX',
    name: 'Sans',
    nullable: false
  })
  Sans!: string;

  @Column({
    type: 'bit',
    name: 'chain_validation',
    nullable: false
  })
  chain_validation!: boolean;

  @Column({
    type: 'nvarchar',
    length: 100,
    name: 'SCT',
    nullable: false
  })
  SCT!: string;

  @Column({
    type: 'nvarchar',
    length: 100,
    name: 'Ct_log',
    nullable: false
  })
  Ct_log!: string;

  @Column({
    type: 'nvarchar',
    length: 100,
    name: 'Status',
    nullable: false,
    default: Status_fingerprint.ACTIVE
  })
  Status!: Status_fingerprint;

  
}