import { DataSource, EntityManager } from 'typeorm';
import type { CreateTemplateCommand, EndorsementTemplate, TemplateSummary } from '../entities/template.entity';
import { TemplateMapper } from '../mappers/template.mapper';
import { EndorsementTemplateModel, EndorsementTypeModel, ProductModel } from '../models';

/**
 * Contrato del repositorio de plantillas (DIP): los servicios dependen de esta
 * interfaz, no de TypeORM. Facilita pruebas unitarias y cambiar el storage.
 */
export interface TemplateRepository {
  findActive(productCode: string, endorsementTypeCode: string): Promise<EndorsementTemplate | null>;
  findAllActive(): Promise<TemplateSummary[]>;
  /** Crea una nueva versión de plantilla (la anterior queda como histórico). */
  createVersion(command: CreateTemplateCommand): Promise<EndorsementTemplate>;
}

const TEMPLATE_RELATIONS = {
  product: true,
  endorsementType: true,
  fields: true,
  dynamicData: true,
  appliedEvents: true,
} as const;

export class TypeOrmTemplateRepository implements TemplateRepository {
  constructor(private readonly dataSource: DataSource) {}

  async findActive(productCode: string, endorsementTypeCode: string): Promise<EndorsementTemplate | null> {
    const model = await this.dataSource.getRepository(EndorsementTemplateModel).findOne({
      where: {
        isActive: true,
        product: { code: productCode, isActive: true },
        endorsementType: { code: endorsementTypeCode, isActive: true },
      },
      relations: TEMPLATE_RELATIONS,
      order: { version: 'DESC' },
    });
    return model ? TemplateMapper.toDomain(model) : null;
  }

  async findAllActive(): Promise<TemplateSummary[]> {
    const models = await this.dataSource.getRepository(EndorsementTemplateModel).find({
      where: { isActive: true, product: { isActive: true }, endorsementType: { isActive: true } },
      relations: { product: true, endorsementType: true },
      order: { product: { code: 'ASC' }, endorsementType: { code: 'ASC' }, version: 'DESC' },
    });
    // Solo la versión vigente (la más alta) por producto/tipo.
    const latest = new Map<string, EndorsementTemplateModel>();
    for (const m of models) {
      const key = `${m.product.code}|${m.endorsementType.code}`;
      if (!latest.has(key)) latest.set(key, m);
    }
    return [...latest.values()].map(TemplateMapper.toSummary);
  }

  async createVersion(command: CreateTemplateCommand): Promise<EndorsementTemplate> {
    const id = await this.dataSource.transaction(async (manager) => {
      const product = await this.upsertCatalog(manager, ProductModel, command.productCode, command.productDescription);
      const type = await this.upsertCatalog(
        manager,
        EndorsementTypeModel,
        command.endorsementTypeCode,
        command.endorsementTypeDescription,
      );

      const templateRepo = manager.getRepository(EndorsementTemplateModel);
      const last = await templateRepo.findOne({
        where: { productId: product.id, endorsementTypeId: type.id },
        order: { version: 'DESC' },
      });

      const model = TemplateMapper.toModel(command, (last?.version ?? 0) + 1);
      model.productId = product.id;
      model.endorsementTypeId = type.id;
      const saved = await templateRepo.save(model);
      return saved.id;
    });

    const created = await this.dataSource.getRepository(EndorsementTemplateModel).findOneOrFail({
      where: { id },
      relations: TEMPLATE_RELATIONS,
    });
    return TemplateMapper.toDomain(created);
  }

  private async upsertCatalog<T extends ProductModel | EndorsementTypeModel>(
    manager: EntityManager,
    target: new () => T,
    code: string,
    description?: string,
  ): Promise<T> {
    const repo = manager.getRepository<ProductModel | EndorsementTypeModel>(target);
    const existing = await repo.findOne({ where: { code } });
    if (existing) return existing as T;
    return (await repo.save(repo.create({ code, description: description ?? code, isActive: true }))) as T;
  }
}
