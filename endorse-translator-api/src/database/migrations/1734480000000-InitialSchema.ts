import { MigrationInterface, QueryRunner, Table, TableColumnOptions } from 'typeorm';

/**
 * Esquema de plantillas dinámicas. Se define con la API de Table de TypeORM para
 * que la misma migración funcione en PostgreSQL (producción) y SQLite (dev/test).
 */
export class InitialSchema1734480000000 implements MigrationInterface {
  name = 'InitialSchema1734480000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const isPostgres = queryRunner.connection.driver.options.type === 'postgres';
    const id: TableColumnOptions = { name: 'id', type: 'integer', isPrimary: true, isGenerated: true, generationStrategy: 'increment' };
    const active: TableColumnOptions = { name: 'is_active', type: 'boolean', default: true };
    const fk = (table: string, column: string, onDelete: 'CASCADE' | 'RESTRICT' = 'RESTRICT') => ({
      name: `fk_${table}_${column}`,
      columnNames: [column],
      referencedTableName: column === 'template_id' ? 'endorsement_template' : column.replace('_id', ''),
      referencedColumnNames: ['id'],
      onDelete,
    });
    const valueRuleColumns: TableColumnOptions[] = [
      { name: 'source_field', type: 'varchar', length: '100', isNullable: true },
      { name: 'default_value', type: 'text', isNullable: true },
      { name: 'data_type', type: 'varchar', length: '20', default: "'STRING'" },
      { name: 'is_required', type: 'boolean', default: false },
    ];

    await queryRunner.createTable(
      new Table({
        name: 'product',
        columns: [
          id,
          { name: 'code', type: 'varchar', length: '60', isUnique: true },
          { name: 'description', type: 'varchar', length: '150' },
          active,
        ],
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'endorsement_type',
        columns: [
          id,
          { name: 'code', type: 'varchar', length: '60', isUnique: true },
          { name: 'description', type: 'varchar', length: '150' },
          active,
        ],
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'endorsement_template',
        columns: [
          id,
          { name: 'product_id', type: 'integer' },
          { name: 'endorsement_type_id', type: 'integer' },
          { name: 'version', type: 'integer' },
          { name: 'description', type: 'varchar', length: '255', isNullable: true },
          active,
          { name: 'created_at', type: isPostgres ? 'timestamp' : 'datetime', default: 'CURRENT_TIMESTAMP' },
        ],
        uniques: [
          { name: 'uq_template_product_type_version', columnNames: ['product_id', 'endorsement_type_id', 'version'] },
        ],
        indices: [
          { name: 'ix_template_lookup', columnNames: ['product_id', 'endorsement_type_id', 'is_active'] },
        ],
        foreignKeys: [fk('endorsement_template', 'product_id'), fk('endorsement_template', 'endorsement_type_id')],
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'template_field',
        columns: [
          id,
          { name: 'template_id', type: 'integer' },
          { name: 'position', type: 'integer' },
          { name: 'target_path', type: 'varchar', length: '255' },
          { name: 'field_kind', type: 'varchar', length: '20', default: "'VALUE'" },
          ...valueRuleColumns,
        ],
        uniques: [
          { name: 'uq_template_field_position', columnNames: ['template_id', 'position'] },
          { name: 'uq_template_field_path', columnNames: ['template_id', 'target_path'] },
        ],
        foreignKeys: [fk('template_field', 'template_id', 'CASCADE')],
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'template_dynamic_data',
        columns: [
          id,
          { name: 'template_id', type: 'integer' },
          { name: 'position', type: 'integer' },
          { name: 'label', type: 'varchar', length: '100' },
          ...valueRuleColumns,
        ],
        uniques: [
          { name: 'uq_template_dynamic_position', columnNames: ['template_id', 'position'] },
          { name: 'uq_template_dynamic_label', columnNames: ['template_id', 'label'] },
        ],
        foreignKeys: [fk('template_dynamic_data', 'template_id', 'CASCADE')],
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'template_applied_event',
        columns: [
          id,
          { name: 'template_id', type: 'integer' },
          { name: 'order_event', type: 'integer' },
          { name: 'description', type: 'varchar', length: '100' },
        ],
        uniques: [{ name: 'uq_template_event_order', columnNames: ['template_id', 'order_event'] }],
        foreignKeys: [fk('template_applied_event', 'template_id', 'CASCADE')],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of [
      'template_applied_event',
      'template_dynamic_data',
      'template_field',
      'endorsement_template',
      'endorsement_type',
      'product',
    ]) {
      await queryRunner.dropTable(table, true);
    }
  }
}
