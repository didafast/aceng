import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import bcrypt from 'bcrypt'
import { isolate } from './isolated.js'
const cleanup = await isolate()
const { app } = await import('../src/app.js')
const { db } = await import('../src/db.js')
const { expire, jakartaDay } = await import('../src/services/circulation.js')
after(async () => {
  await db.$disconnect()
  await cleanup()
})
const [a, b, admin] = [1, 2, 3].map(() =>
  request.agent(app).set('X-STTC', '1').set('Origin', 'http://localhost:5173'),
)
const path = '/api/reservations'
const post = (agent, url, data = {}) => agent.post(url).send(data)
const input = {
  book_id: 30,
  date: jakartaDay(new Date(Date.now() + 86400000)),
  hour: 10,
}
const stock = async (id = 30) =>
  (await db.book.findUniqueOrThrow({ where: { book_id: id } })).available_copies
const ticket = async (agent = a, data = input) =>
  (await post(agent, path, data).expect(201)).body
async function past(code) {
  const pickup_at = new Date(Date.now() - 100000),
    pickup_deadline = new Date(Date.now() - 2000)
  await db.reservation.update({
    where: { booking_code: code },
    data: { pickup_at, pickup_deadline },
  })
}

test('FR-001 NFR-004 autentikasi dan hak akses', async () => {
  await request(app).get('/api/dashboard').expect(401)
  await post(a, '/api/login', {
    nim_nip: '20260001',
    password: 'salah',
  }).expect(401)
  for (const [agent, nim_nip] of [
    [a, '20260001'],
    [b, '20260002'],
    [admin, '900001'],
  ]) {
    const { body } = await post(agent, '/api/login', {
      nim_nip,
      password: process.env.DEMO_PASSWORD,
    }).expect(200)
    assert.equal(body.password_hash, undefined)
    assert.equal(body.role, agent === admin ? 'admin' : 'mahasiswa')
  }
  const users = await db.user.findMany()
  assert.equal(new Set(users.map((u) => u.password_hash)).size, 4)
  assert.ok(
    await bcrypt.compare(process.env.DEMO_PASSWORD, users[0].password_hash),
  )
  await a.get('/api/dashboard').expect(403)
  await post(a, '/api/books').expect(403)
  await post(admin, path, input).expect(403)
  await admin.get('/api/dashboard').expect(200)
  await post(a, path, input).set('Origin', 'https://example.org').expect(403)
})
test('Daftar hanya NIM enam digit dan sandi, lalu ubah profil serta cabut sesi lama', async () => {
  const client = () => request.agent(app).set('X-STTC', '1')
  const fresh = client(),
    second = client()
  const data = { nim_nip: '001234', password: 'a' }
  for (const nim_nip of ['12345', '1234567', '12a456', ' 012345', 123456]) {
    await post(fresh, '/api/register', { ...data, nim_nip }).expect(400)
  }
  await post(fresh, '/api/register', { ...data, password: '' }).expect(400)
  await post(fresh, '/api/register', { ...data, role: 'admin' }).expect(400)
  await fresh.put('/api/me/password').send({}).expect(401)
  const created = await post(fresh, '/api/register', data).expect(201)
  assert.equal(created.body.role, 'mahasiswa')
  assert.equal(created.body.nim_nip, '001234')
  assert.equal(created.body.password_hash, undefined)
  const originalCookie = created.headers['set-cookie'][0].split(';')[0]
  await post(second, '/api/register', data).expect(409)
  await fresh.get('/api/dashboard').expect(403)
  await fresh.patch('/api/me').send({ role: 'admin' }).expect(400)
  await fresh.patch('/api/me').send({ full_name: 'Alya Uji' }).expect(200)
  await post(second, '/api/login', data).expect(200)
  const update = (current_password, new_password) =>
    fresh.put('/api/me/password').send({ current_password, new_password })
  await update('x', '1').expect(400)
  await update('a', '').expect(400)
  await update('a', '1').expect(200)
  await second.get('/api/me').expect(401)
  await request(app).get('/api/me').set('Cookie', originalCookie).expect(401)
  assert.equal(
    (await fresh.get('/api/me').expect(200)).body.full_name,
    'Alya Uji',
  )
  await post(fresh, '/api/logout').expect(204)
  assert.equal(
    await db.session.count({ where: { user_id: created.body.user_id } }),
    0,
  )
  await post(fresh, '/api/login', data).expect(401)
  await post(fresh, '/api/login', { ...data, password: '1' }).expect(200)
  await db.session.updateMany({
    where: { user_id: created.body.user_id },
    data: { expires_at: new Date(0) },
  })
  await fresh.get('/api/me').expect(401)
})
test('FR-002 FR-003 judul, pengarang, ISBN, filter dan detail', async () => {
  const { body: book } = await a.get('/api/books/30').expect(200)
  assert.deepEqual(
    [book.available_copies, book.total_copies, book.shelf_location],
    [1, 3, 'IF-03'],
  )
  for (const q of [book.title, book.author, book.isbn]) {
    const { body } = await request(app)
      .get('/api/books')
      .query({ q, category: 1, stock: 'yes' })
      .expect(200)
    assert.ok(body.items.some((b) => b.book_id === 30))
  }
  assert.equal((await a.get('/api/books?stock=no')).body.total, 1)
  assert.equal((await a.get('/api/books?q=tidakada')).body.total, 0)
  assert.equal((await a.get('/api/books?page=3')).body.items.length, 6)
})
test('FR-004 FR-005 FR-006 NFR-002 perebutan stok terakhir dan pembatalan paralel', async () => {
  await post(a, path, { ...input, hour: 7 }).expect(400)
  assert.equal(await stock(), 1)
  await post(a, path, { ...input, book_id: 29 }).expect(409)
  const results = await Promise.all([
    post(a, path, input),
    post(b, path, input),
  ])
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409])
  const first = results[0].status === 201,
    owner = first ? a : b,
    other = first ? b : a
  const r = results.find((r) => r.status === 201).body
  assert.match(r.booking_code, /^RES-\d{6}-\d{3,9}$/)
  assert.equal(+new Date(r.pickup_deadline) - new Date(r.pickup_at), 7200000)
  assert.equal(await stock(), 0)
  const url = path + '/' + r.booking_code
  await other.get(url).expect(404)
  await post(other, url + '/cancel').expect(404)
  await post(owner, url + '/confirm', { nim_nip: '20260001' }).expect(403)
  const pair = await Promise.all([
    post(owner, url + '/cancel'),
    post(owner, url + '/cancel'),
  ])
  assert.deepEqual(pair.map((x) => x.status).sort(), [200, 409])
  assert.equal(await stock(), 1)
  assert.equal((await owner.get(url)).body.status, 'cancelled')
})
test('FR-007 FR-008 NIM, konfirmasi, pengembalian, ulasan', async () => {
  const { booking_code } = await ticket()
  const url = path + '/' + booking_code
  await post(admin, url + '/confirm', { nim_nip: '00000000' }).expect(409)
  assert.equal(
    (await post(admin, url + '/confirm', { nim_nip: '20260001' }).expect(200))
      .body.status,
    'confirmed',
  )
  await post(admin, url + '/confirm', { nim_nip: '20260001' }).expect(409)
  assert.equal(await stock(), 0)
  const pair = await Promise.all([
    post(admin, url + '/return'),
    post(admin, url + '/return'),
  ])
  assert.deepEqual(pair.map((x) => x.status).sort(), [200, 409])
  assert.equal(await stock(), 1)
  await post(a, '/api/books/30/reviews', {
    rating: 4,
    comment: 'Bagus',
  }).expect(200)
  await post(b, '/api/books/30/reviews', {
    rating: 4,
    comment: 'Bagus',
  }).expect(403)
})
test('FR-008 lewat tenggat, scheduler berulang dan pemeriksaan endpoint', async () => {
  for (const manual of [true, false]) {
    const { booking_code } = await ticket()
    await past(booking_code)
    if (manual) {
      await Promise.all([expire(), expire()])
      await expire()
    }
    await post(admin, path + '/' + booking_code + '/confirm', {
      nim_nip: '20260001',
    }).expect(409)
    assert.equal(
      (await a.get(path + '/' + booking_code)).body.status,
      'expired',
    )
    assert.equal(await stock(), 1)
  }
})
test('FR-008 node-cron mengeksekusi kedaluwarsa tanpa akses HTTP', async () => {
  const { startExpiry } = await import('../src/jobs.js')
  const { booking_code } = await ticket()
  await past(booking_code)
  const job = startExpiry('* * * * * *')
  try {
    for (let i = 0; i < 50 && (await stock()) === 0; i++)
      await new Promise((resolve) => setTimeout(resolve, 100))
    assert.equal(await stock(), 1)
    assert.equal(
      (await db.reservation.findUnique({ where: { booking_code } })).status,
      'expired',
    )
  } finally {
    job.stop()
  }
})
test('FR-009 kategori, CRUD, unggahan dan perlindungan riwayat', async () => {
  const { body: cat } = await post(admin, '/api/categories', {
    category_name: 'Tes',
  }).expect(201)
  const category = '/api/categories/' + cat.category_id
  await admin.put(category).send({ category_name: 'Revisi' }).expect(200)
  const data = {
    title: 'Tes',
    category_id: cat.category_id,
    author: 'Penulis',
    isbn: '1234567890',
    publisher: 'STTC',
    publication_year: 2026,
    shelf_location: 'A',
    total_copies: 4,
    description: 'Deskripsi',
  }
  const { body: book } = await post(admin, '/api/books', data).expect(201)
  const url = '/api/books/' + book.book_id
  await admin.delete(category).expect(409)
  await admin
    .put(url)
    .send({ ...data, shelf_location: 'B', total_copies: 1 })
    .expect(200)
  assert.equal((await a.get(url)).body.shelf_location, 'B')
  assert.equal(await stock(book.book_id), 1)
  await admin.delete(url).expect(204)
  await admin.delete(category).expect(204)
  await admin.delete('/api/books/30').expect(409)
  await admin
    .post('/api/covers')
    .attach('cover', Buffer.from('<svg/>'), 'fake.png')
    .expect(400)
  await admin
    .post('/api/covers')
    .attach('cover', Buffer.alloc(2100000), 'big.png')
    .expect(413)
})
test('Kuota paralel dan integritas seluruh stok', async () => {
  await admin
    .put('/api/settings')
    .send({ open: 8, close: 16, grace: 120, quota: 2 })
    .expect(200)
  const pair = await Promise.all(
    [27, 28].map((book_id) => post(a, path, { ...input, book_id })),
  )
  assert.deepEqual(pair.map((r) => r.status).sort(), [201, 409])
  for (const book of await db.book.findMany({
    include: { reservations: true },
  })) {
    assert.equal(
      book.total_copies -
        book.reservations.filter((r) =>
          ['confirmed', 'pending'].includes(r.status),
        ).length,
      book.available_copies,
    )
  }
  await post(a, '/api/logout').expect(204)
  await a.get(path).expect(401)
})
