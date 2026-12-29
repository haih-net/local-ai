import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import type { Database } from 'better-sqlite3'
import knex, { type Knex } from 'knex'

/** Каталог миграций ядра по умолчанию. */
const MIGRATIONS_DIRECTORY = resolve(import.meta.dirname, 'migrations')

/** Файл SQLite по умолчанию относительно корня проекта. */
const DEFAULT_SQLITE_FILENAME = 'core/server/database/.data/database.sqlite'

/** Ошибка подключения или выполнения запроса с кодом драйвера. */
function databaseErrorCode(error: unknown): string | undefined {
  if (
    error !== null &&
    typeof error === 'object' &&
    'code' in error &&
    typeof error.code === 'string'
  ) {
    return error.code
  }
  return undefined
}

/** Создаёт подключение к БД по переменным окружения без применения миграций. */
export function createDatabase(): Knex {
  const client = process.env.DATABASE_CLIENT?.trim() || 'sqlite'
  if (client !== 'sqlite' && client !== 'pg') {
    throw new Error('DATABASE_CLIENT должен быть sqlite или pg')
  }

  const migrations: Knex.MigratorConfig = {
    directory: MIGRATIONS_DIRECTORY,
    loadExtensions: ['.mjs'],
    extension: 'mjs',
  }

  if (client === 'pg') {
    const url = process.env.DATABASE_URL?.trim()
    if (!url) {
      throw new Error('Для PostgreSQL требуется DATABASE_URL')
    }
    return knex({
      client: 'pg',
      connection: url,
      pool: { min: 0, max: 10 },
      migrations,
      acquireConnectionTimeout: 10_000,
    })
  }

  const configured = process.env.DATABASE_FILENAME?.trim()
  const connectionFilename =
    configured === ':memory:'
      ? ':memory:'
      : resolve(configured || DEFAULT_SQLITE_FILENAME)

  if (connectionFilename !== ':memory:') {
    mkdirSync(dirname(connectionFilename), { recursive: true })
  }

  return knex({
    client: 'better-sqlite3',
    migrations,
    connection: { filename: connectionFilename },
    useNullAsDefault: true,
    pool: {
      min: 1,
      max: 1,
      afterCreate(
        connection: Database,
        done: (error: Error | null, connection: Database) => void,
      ): void {
        try {
          connection.pragma('busy_timeout = 5000')
          connection.pragma('journal_mode = WAL')
          connection.pragma('foreign_keys = ON')
          done(null, connection)
        } catch (error) {
          done(
            error instanceof Error ? error : new Error(String(error)),
            connection,
          )
        }
      },
    },
    acquireConnectionTimeout: 10_000,
  })
}

/** Создаёт базу данных PostgreSQL, если её ещё нет на сервере. */
async function ensurePostgresDatabase(database: Knex): Promise<void> {
  try {
    await database.raw('SELECT 1')
    return
  } catch (error) {
    if (databaseErrorCode(error) !== '3D000') {
      throw error
    }
  }

  const connection = database.client
    .connectionSettings as Knex.PgConnectionConfig

  const name = connection.database || connection.user
  if (!name) {
    throw new Error('Укажите имя базы данных в DATABASE_URL')
  }

  const maintenance = knex({
    client: 'pg',
    connection: {
      ...connection,
      password: connection.password,
      database: 'postgres',
    },
    pool: { min: 0, max: 1 },
    acquireConnectionTimeout: 10_000,
  })

  try {
    await maintenance.raw(`CREATE DATABASE "${name.replaceAll('"', '""')}"`)
  } catch (error) {
    const code = databaseErrorCode(error)
    if (code === '42P04' || code === '23505') {
      await database.raw('SELECT 1')
    } else if (code === '42501') {
      throw new Error(
        `База данных PostgreSQL "${name}" не существует, а роли не разрешено её создавать`,
        { cause: error },
      )
    } else {
      throw error
    }
  } finally {
    await maintenance.destroy()
  }
}

/** Применяет все ожидающие миграции и возвращает их количество и имена. */
export async function migrateDatabase(
  database: Knex,
): Promise<[number, string[]]> {
  if (database.client.config.client !== 'better-sqlite3') {
    await ensurePostgresDatabase(database)
    return database.migrate.latest()
  }

  const deadline = Date.now() + 10_000
  for (;;) {
    try {
      // Knex отключает обработку ответов на клиенте, используемом миграциями.
      const migrationDatabase = database.withUserParams({
        ...database.userParams,
      })

      return await migrationDatabase.transaction(async (trx) => {
        // Блокировка нужна и для создания служебной таблицы Knex.
        await trx.raw(
          'CREATE TABLE IF NOT EXISTS database_migration_lock (id INTEGER PRIMARY KEY)',
        )
        await trx.raw(
          'INSERT OR IGNORE INTO database_migration_lock (id) VALUES (1)',
        )
        return trx.migrate.latest()
      })
    } catch (error) {
      const code = databaseErrorCode(error)
      if (
        (code !== 'SQLITE_BUSY' && code !== 'SQLITE_BUSY_SNAPSHOT') ||
        Date.now() >= deadline
      ) {
        throw error
      }
      // Другая запись могла сломать снимок транзакции: начинаем заново.
      await delay(50)
    }
  }
}

let database: Knex | undefined

/** Возвращает общее подключение к БД, создавая его при первом обращении. */
export function getDatabase(): Knex {
  database ??= createDatabase()
  return database
}
