/**
 * Переносит расположение профиля с агента на конфигурацию.
 * Глобальная папка `.codex` теперь принадлежит конфигурации, а агенты только
 * ссылаются на конфигурацию и хранят личные настройки.
 * @param {import('knex').Knex} db
 */
export async function up(db) {
  await db.schema.alterTable('agent_configs', (table) => {
    table.text('folder')
  })

  const configurations = await db('agent_configs').select('id')
  for (const configuration of configurations) {
    const agents = await db('agents')
      .where({ configId: configuration.id })
      .select('folder')
    const hasGlobalFolder = agents.some((agent) => agent.folder === '.codex')
    await db('agent_configs')
      .where({ id: configuration.id })
      .update({ folder: hasGlobalFolder ? '.codex' : null })
  }

  await db.raw(
    'CREATE UNIQUE INDEX IF NOT EXISTS agent_configs_folder_unique ON agent_configs (folder)',
  )

  if (db.client.config.client === 'better-sqlite3') {
    await db.schema.createTable('agents_next', (table) => {
      table.text('id').primary().notNullable()
      table.text('name').notNullable()
      table.text('configId')
      table.text('settings')
      table.text('createdAt').notNullable()
      table.text('updatedAt').notNullable()
    })
    await db.raw(
      'INSERT INTO agents_next (id, name, configId, settings, createdAt, updatedAt) SELECT id, name, configId, settings, createdAt, updatedAt FROM agents',
    )
    await db.schema.dropTable('agents')
    await db.schema.renameTable('agents_next', 'agents')
    await db.schema.alterTable('agents', (table) => {
      table.index(['configId'], 'agents_config_id_index')
    })
  } else {
    await db.schema.alterTable('agents', (table) => {
      table.dropColumn('folder')
    })
  }
}

/**
 * Возвращает хранение папки в agents; уникальность `.codex` у конфигураций
 * при откате снимается.
 * @param {import('knex').Knex} db
 */
export async function down(db) {
  await db.raw('DROP INDEX IF EXISTS agent_configs_folder_unique')

  if (db.client.config.client === 'better-sqlite3') {
    await db.schema.createTable('agents_next', (table) => {
      table.text('id').primary().notNullable()
      table.text('name').notNullable()
      table.text('folder')
      table.text('configId')
      table.text('settings')
      table.text('createdAt').notNullable()
      table.text('updatedAt').notNullable()
    })
    await db.raw(
      'INSERT INTO agents_next (id, name, folder, configId, settings, createdAt, updatedAt) SELECT id, name, NULL, configId, settings, createdAt, updatedAt FROM agents',
    )
    await db.schema.dropTable('agents')
    await db.schema.renameTable('agents_next', 'agents')
    await db.schema.alterTable('agents', (table) => {
      table.index(['configId'], 'agents_config_id_index')
    })
  } else {
    await db.schema.alterTable('agents', (table) => {
      table.text('folder')
    })
  }

  await db.schema.alterTable('agent_configs', (table) => {
    table.dropColumn('folder')
  })
}
