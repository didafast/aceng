import {
  existsSync,
  writeFileSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
} from 'node:fs'
import { execFileSync, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { resolve, join } from 'node:path'
import { parseEnv } from 'node:util'

const base = resolve('.local'),
  data = join(base, 'pgdata')
const bin =
  process.env.PG_BIN ||
  (existsSync('D:/Program Files/Postgresql/bin/initdb.exe')
    ? 'D:/Program Files/Postgresql/bin'
    : '')
const call = (cmd, ...args) =>
  execFileSync(join(bin, cmd), args, { stdio: 'inherit' })
const npm = (...args) =>
  execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
    stdio: 'inherit',
  })
const env = 'backend/.env'
if (process.argv[2] === 'stop') {
  call('pg_ctl', '-D', data, '-m', 'fast', 'stop')
  process.exit()
}
if (process.env.NODE_ENV === 'production')
  throw Error('Setup hanya untuk demo lokal.')
mkdirSync(base, { recursive: true })
const secret = () => randomBytes(32).toString('hex')
if (!existsSync(env)) {
  if (existsSync(join(data, 'PG_VERSION')))
    throw Error('Pulihkan backend/.env untuk klaster lokal yang sudah ada.')
  writeFileSync(
    env,
    `DATABASE_URL=postgresql://sttc:${secret()}@127.0.0.1:15432/postgres\nWEB_ORIGIN=http://localhost:5173\nDEMO_PASSWORD=${randomBytes(9).toString('base64url')}\n`,
    { mode: 0o600 },
  )
}
const config = parseEnv(readFileSync(env, 'utf8'))
if (
  !/^postgresql:\/\/sttc:[a-f0-9]{64}@127\.0\.0\.1:15432\/postgres$/.test(
    config.DATABASE_URL,
  ) ||
  config.NODE_ENV === 'production' ||
  process.env.DATABASE_URL
)
  throw Error('Gunakan migrate dan seed manual untuk konfigurasi kustom.')
if (!existsSync(join(data, 'PG_VERSION'))) {
  const file = join(base, 'init.pw')
  writeFileSync(file, new URL(config.DATABASE_URL).password, { mode: 0o600 })
  try {
    call(
      'initdb',
      '-D',
      data,
      '-U',
      'sttc',
      '--pwfile=' + file,
      '-A',
      'scram-sha-256',
      '--encoding=UTF8',
      '--locale=C',
    )
  } finally {
    unlinkSync(file)
  }
}
const ready = spawnSync(join(bin, 'pg_isready'), [
  '-h',
  '127.0.0.1',
  '-p',
  '15432',
  '-U',
  'sttc',
  '-d',
  'postgres',
])
if (ready.status !== 0) {
  call(
    'pg_ctl',
    '-D',
    data,
    '-l',
    join(base, 'postgres.log'),
    '-o',
    '-h 127.0.0.1 -p 15432',
    '-w',
    'start',
  )
}
const generated = 'node_modules/.prisma/client/schema.prisma'
if (
  !existsSync(generated) ||
  !readFileSync(generated).equals(readFileSync('backend/prisma/schema.prisma'))
)
  npm('run', 'generate', '-w', 'backend')
npm('run', 'migrate')
npm('run', 'seed')
console.log(
  'Demo lokal siap. Sandi demo tersimpan di backend/.env (DEMO_PASSWORD).',
)
