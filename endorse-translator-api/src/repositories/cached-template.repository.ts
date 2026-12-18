import type { CreateTemplateCommand, EndorsementTemplate, TemplateSummary } from '../entities/template.entity';
import type { TemplateRepository } from './template.repository';

interface CacheEntry {
  value: EndorsementTemplate | null;
  expiresAt: number;
}

/**
 * Decorator: cachea en memoria la plantilla activa por (producto, tipo) para no
 * golpear la BD en cada traducción. Se invalida al crear una nueva versión.
 */
export class CachedTemplateRepository implements TemplateRepository {
  private readonly cache = new Map<string, CacheEntry>();

  constructor(
    private readonly inner: TemplateRepository,
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  async findActive(productCode: string, endorsementTypeCode: string): Promise<EndorsementTemplate | null> {
    const key = `${productCode}|${endorsementTypeCode}`;
    const hit = this.cache.get(key);
    if (hit && hit.expiresAt > this.now()) return hit.value;

    const value = await this.inner.findActive(productCode, endorsementTypeCode);
    this.cache.set(key, { value, expiresAt: this.now() + this.ttlMs });
    return value;
  }

  findAllActive(): Promise<TemplateSummary[]> {
    return this.inner.findAllActive();
  }

  async createVersion(command: CreateTemplateCommand): Promise<EndorsementTemplate> {
    const created = await this.inner.createVersion(command);
    this.cache.delete(`${command.productCode}|${command.endorsementTypeCode}`);
    return created;
  }
}
