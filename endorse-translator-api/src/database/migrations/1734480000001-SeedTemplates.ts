import { MigrationInterface, QueryRunner } from 'typeorm';
import { TemplateMapper } from '../../mappers/template.mapper';
import { EndorsementTemplateModel, EndorsementTypeModel, ProductModel } from '../../models';
import { SEED_TEMPLATES } from '../seeds/templates.seed';

/**
 * Carga de datos inicial (versionada como migración para que todos los
 * ambientes partan del mismo estado). Nuevas plantillas se agregan vía
 * POST /api/v1/templates o con otra migración de datos, sin cambiar código.
 */
export class SeedTemplates1734480000001 implements MigrationInterface {
  name = 'SeedTemplates1734480000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const manager = queryRunner.manager;
    for (const seed of SEED_TEMPLATES) {
      const product =
        (await manager.findOne(ProductModel, { where: { code: seed.productCode } })) ??
        (await manager.save(ProductModel, {
          code: seed.productCode,
          description: seed.productDescription ?? seed.productCode,
          isActive: true,
        }));
      const type =
        (await manager.findOne(EndorsementTypeModel, { where: { code: seed.endorsementTypeCode } })) ??
        (await manager.save(EndorsementTypeModel, {
          code: seed.endorsementTypeCode,
          description: seed.endorsementTypeDescription ?? seed.endorsementTypeCode,
          isActive: true,
        }));

      const model = TemplateMapper.toModel(seed, 1);
      model.productId = product.id;
      model.endorsementTypeId = type.id;
      await manager.save(EndorsementTemplateModel, model);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DELETE FROM template_applied_event');
    await queryRunner.query('DELETE FROM template_dynamic_data');
    await queryRunner.query('DELETE FROM template_field');
    await queryRunner.query('DELETE FROM endorsement_template');
    await queryRunner.query('DELETE FROM endorsement_type');
    await queryRunner.query('DELETE FROM product');
  }
}
