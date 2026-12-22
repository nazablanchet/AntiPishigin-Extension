import { Entity, Column, OneToMany, Check, BeforeUpdate, BeforeInsert ,ManyToOne, JoinColumn
} from 'typeorm';
import { BaseEntity } from './BaseEntities.js';
import { UserPage } from './User_Pages.js';
import { User } from './User.js';

@Entity({ name: 'verification_events' }) // Define el nombre físico de la tabla en SQL Server
@Check('domain_lowercase', 'domain = LOWER(domain)')
export class VerificationEvents extends BaseEntity {

  // Clave Foránea a la tabla 'USER_PAGES'
    @ManyToOne(() => UserPage, (UserPage) => UserPage.verificationEvents, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'user_page_id' })
    UserPage!: UserPage;

    @ManyToOne(() => User, (user) => user.verificationEvents, { onDelete: 'NO ACTION' })
    @JoinColumn({ name: 'user_id' })
    user!: User;
  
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
    length: 100,
    name: 'emisor',
    nullable: false
  })
  emisor!: string;

  @Column({
    type: 'datetime2',
    precision: 7,
    name: 'Fecha_emision',
    nullable: false
  })
  Fecha_emision!: Date;

  @Column({
    type: 'datetime2',
    precision: 7,
    name: 'Fecha_expiracion',
    nullable: false
  })
  Fecha_expiracion!: Date;

  @Column({
    type: 'nvarchar',
    length: 100,
    name: 'emiso_organization',
    nullable: false
  })
  emiso_organization!: string;

  @Column({
    type: 'nvarchar',
    length: 100,
    name: 'Sans',
    nullable: false
  })
  Sans!: string;

  @Column({
    type: 'nvarchar',
    length: 100,
    name: 'chain_validation',
    nullable: false
  })
  chain_validation!: string;

  @Column({
    type: 'nvarchar',
    length: 100,
    name: 'chain_error',
    nullable: false
  })
  chain_error!: string;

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
    name: 'domain',
    nullable: false
  })
  domain!: string;

  @Column({
    type: 'datetime2',
    precision: 7,
    name: 'Checked_it',
    nullable: false
  })
  Checked_it!: Date;

  @BeforeInsert()
  @BeforeUpdate()
  toLowerCase() {
    if (this.domain) {
      this.domain = this.domain.toLowerCase();
    }
  }

  
  
}