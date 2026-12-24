/** Создаёт таблицу переиспользуемых конфигураций Codex и связь агентов с ней. @param {import('knex').Knex} db */
export async function up(db) {
  await db.schema.createTable('agent_configs', (table) => {
    table.text('id').primary().notNullable()
    table.text('name').notNullable()
    table.text('createdAt').notNullable()
    table.text('updatedAt').notNullable()
  })

  await db.schema.alterTable('agents', (table) => {
    table.text('configId')
    table.index(['configId'], 'agents_config_id_index')
  })
}

/** Удаляет связь агентов с конфигурациями и таблицу конфигураций. @param {import('knex').Knex} db */
export async function down(db) {
  await db.schema.alterTable('agents', (table) => {
    table.dropIndex(['configId'], 'agents_config_id_index')
    table.dropColumn('configId')
  })
  await db.schema.dropTable('agent_configs')
}
