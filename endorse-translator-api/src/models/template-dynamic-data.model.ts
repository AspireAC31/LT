import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import type { DataType } from '../entities/template.entity';
import { EndorsementTemplateModel } from './endorsement-template.model';

/** Orden, etiqueta y origen de cada elemento de eventEntity.dynamicData. */
@Entity({ name: 'template_dynamic_data' })
@Unique('uq_template_dynamic_position', ['templateId', 'position'])
@Unique('uq_template_dynamic_label', ['templateId', 'label'])
export class TemplateDynamicDataModel {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'template_id', type: 'int' })
  templateId: number;

  @Column({ type: 'int' })
  position: number;

  /** "etiqueta" que espera el core. Ej: NumeroPolizaEndoso */
  @Column({ type: 'varchar', length: 100 })
  label: string;

  @Column({ name: 'source_field', type: 'varchar', length: 100, nullable: true })
  sourceField: string | null;

  @Column({ name: 'default_value', type: 'text', nullable: true })
  defaultValue: string | null;

  @Column({ name: 'data_type', type: 'varchar', length: 20, default: 'STRING' })
  dataType: DataType;

  @Column({ name: 'is_required', type: 'boolean', default: false })
  isRequired: boolean;

  @ManyToOne(() => EndorsementTemplateModel, (t) => t.dynamicData, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'template_id' })
  template: EndorsementTemplateModel;
}
