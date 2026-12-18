import 'dotenv/config'
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { PrismaClient } from '@prisma/client'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
export async function isolate() {
  const url = new URL(process.env.DATABASE_URL)
  if (
    process.env.NODE_ENV === 'production' ||
    !['localhost', '127.0.0.1'].includes(url.hostname)
  )
    throw Error('Gunakan PostgreSQL lokal untuk pengujian.')
  const schema = 'test_' + randomBytes(10).toString('hex')
  url.searchParams.set('schema', schema)
  process.env.DATABASE_URL = url.href
  process.env.DEMO_PASSWORD = randomBytes(14).toString('hex')
  process.env.NODE_ENV = 'test'
  execFileSync(
    process.execPath,
    [
      require
        .resolve('prisma/package.json')
        .replace('package.json', 'build/index.js'),
      'migrate',
      'deploy',
    ],
    { stdio: 'inherit' },
  )
  execFileSync(process.execPath, ['prisma/seed.js'], { stdio: 'inherit' })
  return async () => {
    const connection = new PrismaClient()
    try {
      await connection.$executeRawUnsafe('DROP SCHEMA "' + schema + '" CASCADE')
    } finally {
      await connection.$disconnect()
    }
  }
}
