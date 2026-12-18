import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import type { DataType, FieldKind } from '../entities/template.entity';
import { EndorsementTemplateModel } from './endorsement-template.model';

/**
 * Define cada nodo del JSON de salida (estructura raíz): ruta destino, de dónde
 * sale el valor (campo del JSON plano o valor por defecto) y su posición.
 */
@Entity({ name: 'template_field' })
@Unique('uq_template_field_position', ['templateId', 'position'])
@Unique('uq_template_field_path', ['templateId', 'targetPath'])
export class TemplateFieldModel {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'template_id', type: 'int' })
  templateId: number;

  @Column({ type: 'int' })
  position: number;

  /** Ruta en el JSON del core. Ej: "riskUnitEntities[0].plansEntity.description". */
  @Column({ name: 'target_path', type: 'varchar', length: 255 })
  targetPath: string;

  /** VALUE | DYNAMIC_DATA | APPLIED_EVENTS */
  @Column({ name: 'field_kind', type: 'varchar', length: 20, default: 'VALUE' })
  fieldKind: FieldKind;

  /** Clave del JSON plano de entrada. NULL = valor constante (usa default_value). */
  @Column({ name: 'source_field', type: 'varchar', length: 100, nullable: true })
  sourceField: string | null;

  /** Valor por defecto serializado como texto; se interpreta según data_type. */
  @Column({ name: 'default_value', type: 'text', nullable: true })
  defaultValue: string | null;

  /** STRING | NUMBER | BOOLEAN | DATE | JSON */
  @Column({ name: 'data_type', type: 'varchar', length: 20, default: 'STRING' })
  dataType: DataType;

  @Column({ name: 'is_required', type: 'boolean', default: false })
  isRequired: boolean;

  @ManyToOne(() => EndorsementTemplateModel, (t) => t.fields, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'template_id' })
  template: EndorsementTemplateModel;
}
