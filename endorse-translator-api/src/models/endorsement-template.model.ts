import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { EndorsementTypeModel } from './endorsement-type.model';
import { ProductModel } from './product.model';
import { TemplateAppliedEventModel } from './template-applied-event.model';
import { TemplateDynamicDataModel } from './template-dynamic-data.model';
import { TemplateFieldModel } from './template-field.model';

/**
 * Cabecera de la plantilla: una por (producto, tipo de endoso, versión).
 * La versión activa vigente es la de mayor número con is_active = true.
 */
@Entity({ name: 'endorsement_template' })
@Unique('uq_template_product_type_version', ['productId', 'endorsementTypeId', 'version'])
export class EndorsementTemplateModel {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'product_id', type: 'int' })
  productId: number;

  @Column({ name: 'endorsement_type_id', type: 'int' })
  endorsementTypeId: number;

  @Column({ type: 'int' })
  version: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => ProductModel, { nullable: false })
  @JoinColumn({ name: 'product_id' })
  product: ProductModel;

  @ManyToOne(() => EndorsementTypeModel, { nullable: false })
  @JoinColumn({ name: 'endorsement_type_id' })
  endorsementType: EndorsementTypeModel;

  @OneToMany(() => TemplateFieldModel, (f) => f.template, { cascade: true })
  fields: TemplateFieldModel[];

  @OneToMany(() => TemplateDynamicDataModel, (d) => d.template, { cascade: true })
  dynamicData: TemplateDynamicDataModel[];

  @OneToMany(() => TemplateAppliedEventModel, (e) => e.template, { cascade: true })
  appliedEvents: TemplateAppliedEventModel[];
}
