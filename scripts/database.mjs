// @ts-check
import { loadEnvironment } from '../core/server/environment.ts'
import { getDatabase, migrateDatabase } from '../core/server/database/index.ts'

loadEnvironment()

const db = getDatabase()

try {
  const [command = 'migrate', name] = process.argv.slice(2)
  switch (command) {
    case 'migrate':
      console.log(await migrateDatabase(db))
      break
    case 'migrations': {
      const [completed, pending] = await db.migrate.list()
      console.log({ completed, pending })
      break
    }
    case 'make':
      if (!name || !/^[a-zA-Z0-9_-]+$/.test(name)) {
        throw new Error(
          'Укажите имя миграции из латинских букв, цифр, подчёркиваний или дефисов',
        )
      }
      console.log(
        await db.migrate.make(name, {
          stub: 'core/server/database/migration.stub',
        }),
      )
      break
    default:
      throw new Error('Ожидается команда migrate, migrations или make <name>')
  }
} catch (error) {
  console.error(error)
  process.exitCode = 1
} finally {
  await db.destroy()
}
