/** Создаёт таблицу ярлыков рабочего стола. @param {import('knex').Knex} db */
export async function up(db) {
  await db.schema.createTable('desktop_shortcuts', (table) => {
    table.text('id').primary().notNullable()
    table.text('title').notNullable()
    table.text('icon').notNullable()
    table.text('target_kind').notNullable()
    table.text('target_id').notNullable()
    table.integer('order').notNullable().defaultTo(0)
    table.text('createdAt').notNullable()
    table.text('updatedAt').notNullable()
    table.index(['order', 'createdAt'])
  })
}

/** Удаляет таблицу ярлыков рабочего стола. @param {import('knex').Knex} db */
export async function down(db) {
  await db.schema.dropTable('desktop_shortcuts')
}
