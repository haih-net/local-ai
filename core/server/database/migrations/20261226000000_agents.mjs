/** Создаёт таблицу метаданных управляемых агентов. @param {import('knex').Knex} db */
export async function up(db) {
  await db.schema.createTable('agents', (table) => {
    table.text('id').primary().notNullable()
    table.text('name').notNullable()
    table.text('folder').notNullable().unique()
    table.text('createdAt').notNullable()
    table.text('updatedAt').notNullable()
  })
}

/** Удаляет таблицу метаданных управляемых агентов. @param {import('knex').Knex} db */
export async function down(db) {
  await db.schema.dropTable('agents')
}
