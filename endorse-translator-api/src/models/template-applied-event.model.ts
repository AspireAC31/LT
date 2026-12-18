import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { EndorsementTemplateModel } from './endorsement-template.model';

/** Lista y orden de eventAppliedEntities. */
@Entity({ name: 'template_applied_event' })
@Unique('uq_template_event_order', ['templateId', 'orderEvent'])
export class TemplateAppliedEventModel {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'template_id', type: 'int' })
  templateId: number;

  @Column({ name: 'order_event', type: 'int' })
  orderEvent: number;

  @Column({ type: 'varchar', length: 100 })
  description: string;

  @ManyToOne(() => EndorsementTemplateModel, (t) => t.appliedEvents, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'template_id' })
  template: EndorsementTemplateModel;
}
