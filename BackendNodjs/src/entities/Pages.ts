import { Entity, Column, OneToMany, Check, BeforeUpdate, BeforeInsert} from 'typeorm';
import { BaseEntity } from './BaseEntities.js';
import { UserPage } from './User_Pages.js';

@Entity({ name: 'pages' }) // Define el nombre físico de la tabla en SQL Server
// @Check('domain_lowercase', 'domain = LOWER(domain)')
export class Pages extends BaseEntity {

  @Column({
    type: 'nvarchar',
    length: 100,
    name: 'domain',
    nullable: false
  })
  domain!: string;

  // Relación uno a muchos con la tabla intermedia
  @OneToMany(() => UserPage, (userPage) => userPage.page)
  userPages!: UserPage[];

  @BeforeInsert()
  @BeforeUpdate()
  toLowerCase() {
    if (this.domain) {
      this.domain = this.domain.toLowerCase();
    }
  }

}