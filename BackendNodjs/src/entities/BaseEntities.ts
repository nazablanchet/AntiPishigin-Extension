import {
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn
} from 'typeorm';

export abstract class BaseEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string; // Usar UUID en SQL Server proporciona identificadores globales únicos y seguros

  @CreateDateColumn({
    type: 'datetime2',
    name: 'created_at',
    comment: 'Fecha y hora de creación del registro'
  })
  createdAt!: Date;

  @UpdateDateColumn({
    type: 'datetime2',
    name: 'updated_at',
    comment: 'Última fecha de modificación'
  })
  updatedAt!: Date;
}