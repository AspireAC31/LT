import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Catálogo de tipos de endoso (ej. CambioFrecuencia). */
@Entity({ name: 'endorsement_type' })
export class EndorsementTypeModel {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 60, unique: true })
  code: string;

  @Column({ type: 'varchar', length: 150 })
  description: string;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;
}
