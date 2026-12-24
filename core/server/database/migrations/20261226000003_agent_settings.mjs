/** Добавляет агенту индивидуальные настройки, переопределяющие конфигурацию. @param {import('knex').Knex} db */
export async function up(db) {
  await db.schema.alterTable('agents', (table) => {
    table.text('settings')
  })
}

/** Удаляет индивидуальные настройки агента. @param {import('knex').Knex} db */
export async function down(db) {
  await db.schema.alterTable('agents', (table) => {
    table.dropColumn('settings')
  })
}
