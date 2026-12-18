import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'
import { mkdir } from 'node:fs/promises'
process.chdir('backend')
const { isolate } = await import('../backend/tests/isolated.js')
const clean = await isolate()
const origin = 'http://localhost:5188'
process.env.WEB_ORIGIN = origin
process.env.SERVE_WEB = '1'
const { app } = await import('../backend/src/app.js'),
  { db } = await import('../backend/src/db.js')
const server = app.listen(5188, '127.0.0.1')
let browser, page
const dir = '../.local/screens'
await mkdir(dir, { recursive: true })
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true })
  console.log('Chrome', browser.version(), new Date().toISOString())
  const errors = []
  async function open(width, height) {
    const p = await browser.newPage({
      baseURL: origin,
      viewport: { width, height },
      isMobile: width <= 940,
      hasTouch: width <= 940,
    })
    p.setDefaultTimeout(6500)
    p.on('pageerror', (e) => {
      console.log(e)
      errors.push(e.message)
    })
    return p
  }
  const button = (name) => page.getByRole('button', { name, exact: true })
  async function shot(name) {
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: dir + '/' + name + '.png' })
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    )
    assert.equal(width, 0, name + ' meluber')
    const overflow = await page
      .locator('nav, .orderCard, .bookbody, dialog[open], .tabs, .tablebox')
      .evaluateAll((els) =>
        els
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => el.className || el.tagName),
      )
    assert.deepEqual(overflow, [], name + ' terpotong: ' + overflow.join(', '))
  }
  async function login(nim) {
    await page.goto('/masuk')
    await page.locator('[name=nim_nip]').fill(nim)
    await page.locator('[name=password]').fill(process.env.DEMO_PASSWORD)
    await page.locator('form button.btn').click()
    await page.waitForURL(nim === '900001' ? '**/admin' : '**/')
  }
  for (const [w, h] of [
    [1440, 980],
    [1024, 768],
    [768, 1024],
    [667, 375],
    [390, 844],
    [320, 700],
  ]) {
    page = await open(w, h)
    await page.goto('/')
    await page.locator('.book').first().waitFor()
    await shot('home' + w)
    await page.locator('.hero input').fill('Sistem Basis Data')
    await button('Cari').click()
    await page.locator('.filters').waitFor()
    if (w <= 940) {
      await page
        .getByRole('combobox', { name: 'Kategori buku' })
        .selectOption({ label: 'Teknik Informatika' })
      await page.waitForURL(/category=\d+/)
    }
    await page.locator('.book:only-child').waitFor()
    assert.equal(await page.locator('.book').count(), 1)
    await shot('catalog' + w)
    await page.locator('.book').first().click()
    await button('Reservasi Sekarang').waitFor()
    await shot('detail' + w)
    await page.close()
  }
  page = await open(390, 844)
  await page.goto('/buku/30')
  await button('Reservasi Sekarang').click()
  await page.locator('form a[href="/daftar"]').click()
  const nimField = page.locator('[name=nim_nip]')
  await nimField.waitFor()
  await shot('signup')
  await page.locator('[name=password]').fill('a')
  for (const incorrect of ['12345', '1234567', '0a2345']) {
    await nimField.fill(incorrect)
    await button('Daftar').click()
    await page.getByText('NIM harus tepat 6 angka.').waitFor()
  }
  await nimField.fill('001234')
  await button('Daftar').click()
  await page.waitForURL('**/pesan/30')
  await page.getByLabel('Jam pengambilan').waitFor()
  await page.getByRole('link', { name: 'Profil saya' }).click()
  await button('Ubah nama').click()
  await page.locator('[name=full_name]').fill('Alya Uji')
  await button('Simpan perubahan').click()
  await page.getByText('Alya Uji', { exact: true }).waitFor()
  await button('Ganti kata sandi').click()
  await page.locator('[name=current_password]').fill('x')
  await page.locator('[name=new_password]').fill('1')
  await button('Simpan perubahan').click()
  await page.getByText('Kata sandi lama salah.').waitFor()
  await page.locator('[name=current_password]').fill('a')
  await button('Simpan perubahan').click()
  await page.locator('dialog').waitFor({ state: 'hidden' })
  await page.reload()
  await button('Ganti kata sandi').waitFor()
  await shot('profile')
  await page.locator('main').getByRole('button', { name: 'Keluar' }).click()
  await page.waitForURL('**/')
  await page.locator('header a[href="/masuk"]').click()
  await page.waitForURL('**/masuk')
  await nimField.fill('001234')
  await page.locator('[name=password]').fill('1')
  await button('Masuk').click()
  await page.waitForURL('**/')
  await page.getByRole('link', { name: 'Profil saya' }).waitFor()
  await page.close()
  console.log(
    'PASS daftar enam angka, kembali ke reservasi, profil, ganti sandi, keluar, masuk ulang',
  )
  page = await open(1440, 900)
  const load = [],
    search = []
  for (let i = 0; i < 5; i++) {
    const start = Date.now()
    await page.goto('/katalog')
    await page.locator('.book h3').first().waitFor()
    load.push(Date.now() - start)
    await page.locator('.search input').fill('Kalkulus')
    const sent = Date.now()
    await button('Cari').click()
    await page.locator('.book:only-child h3').waitFor()
    search.push(Date.now() - sent)
    await page.locator('.book').click()
    await button('Stok habis').waitFor()
    assert.ok(await button('Stok habis').isDisabled())
  }
  console.log({ load, search })
  await login('20260001')
  await page.goto('/admin')
  await page.waitForURL('**/')
  async function order(id) {
    await page.goto('/buku/' + id)
    await button('Reservasi Sekarang').click()
    await page.getByLabel('Jam pengambilan').selectOption('10')
    await shot('booking' + id)
    await button('Konfirmasi Reservasi').click()
    await page.locator('.ticket .code').waitFor()
    return page.locator('.code').innerText()
  }
  await order(28)
  await page.locator('.ticket a').click()
  await page
    .locator('article')
    .filter({ hasText: 'Ergonomi Industri' })
    .waitFor()
  await page
    .locator('article')
    .filter({ hasText: 'Ergonomi Industri' })
    .getByRole('button')
    .click()
  await button('Ya, batalkan').click()
  await page.locator('dialog').waitFor({ state: 'hidden' })
  await page.setViewportSize({ width: 390, height: 844 })
  const code = await order(30)
  console.log('Tiket', code)
  await shot('ticket')
  const png = await page.locator('.ticket svg').first().screenshot()
  const pixels = PNG.sync.read(png)
  assert.equal(
    jsQR(new Uint8ClampedArray(pixels.data), pixels.width, pixels.height).data,
    code,
  )
  const student = page
  await student.locator('nav a[href="/reservasi"]').click()
  await student.locator('.orderCard').filter({ hasText: code }).waitFor()
  for (const [width, height] of [
    [320, 568],
    [360, 800],
    [390, 844],
    [430, 932],
    [768, 1024],
    [1024, 768],
    [1440, 900],
  ]) {
    await student.setViewportSize({ width, height })
    await shot('orders' + width)
    if (width <= 430) {
      const actions = await student
        .locator('.orderActions')
        .first()
        .boundingBox()
      const nav = await student.locator('nav').boundingBox()
      assert.ok(
        actions.y + actions.height <= nav.y,
        'Navigasi menutupi tombol tiket ' + width,
      )
    }
  }
  await student.setViewportSize({ width: 390, height: 844 })
  await student
    .locator('.orderCard')
    .filter({ hasText: code })
    .getByRole('link', { name: 'Lihat tiket' })
    .click()
  await student.locator('.ticket').waitFor()
  page = await open(1366, 900)
  await login('900001')
  await page.locator('.chart').waitFor()
  await shot('admin')
  await page.setViewportSize({ width: 320, height: 640 })
  await shot('admin-small')
  await button('Menu').click()
  await shot('admin-drawer')
  await button('Tutup menu').click()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate((base64) => {
    navigator.mediaDevices.getUserMedia = async () => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + base64
      await img.decode()
      const c = document.createElement('canvas')
      c.width = c.height = 380
      const draw = () => c.getContext('2d').drawImage(img, 0, 0, 380, 380)
      draw()
      const stream = c.captureStream(10)
      const timer = setInterval(
        () => (stream.active ? draw() : clearInterval(timer)),
        120,
      )
      return stream
    }
  }, png.toString('base64'))
  await button('Pindai QR').click()
  await page.waitForURL('**/admin/reservasi?*')
  await page.getByRole('heading', { name: 'Reservasi', exact: true }).waitFor()
  await page.locator('.circulation').waitFor()
  await shot('admin-reservasi')
  await page.locator('tr').filter({ hasText: code }).getByRole('button').click()
  await page.locator('dialog input').fill('20260001')
  await shot('admin-confirm')
  await button('Konfirmasi pengambilan').click()
  await page.locator('dialog').waitFor({ state: 'hidden' })
  await page.goto('/admin/pengembalian')
  await page.getByLabel('Cari transaksi').fill(code)
  await button('Cari').click()
  await page.waitForURL('**/admin/pengembalian?*')
  await page.locator('tr').filter({ hasText: code }).getByRole('button').click()
  await button('Konfirmasi pengembalian').click()
  await page.locator('dialog').waitFor({ state: 'hidden' })
  await student.reload()
  await student.getByText('Dikembalikan', { exact: true }).first().waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/admin/buku')
  await page.locator('table').waitFor()
  await shot('admin-mobile')
  await button('Tambah Buku').click()
  await page.setViewportSize({ width: 667, height: 375 })
  await shot('admin-editor-landscape')
  await page.setViewportSize({ width: 320, height: 640 })
  await shot('admin-editor')
  await page.locator('dialog input[name=title]').fill('Uji Browser')
  for (const [k, v] of Object.entries({
    author: 'Alya',
    publisher: 'Kampus',
    isbn: '1234567890',
    publication_year: '2025',
    shelf_location: 'X-1',
    total_copies: '4',
    description: 'Tes browser',
  }))
    await page.locator('dialog [name=' + k + ']').fill(v)
  await page.locator('dialog select').selectOption({ index: 1 })
  await page
    .locator('input[type=file]')
    .setInputFiles('../frontend/public/sttc.png')
  await button('Simpan').click()
  const row = page.locator('tr').filter({ hasText: 'Uji Browser' })
  await row.waitFor()
  await row.getByLabel('Edit').click()
  await page.locator('dialog [name=shelf_location]').fill('X-2')
  await button('Simpan').click()
  await row.getByText('X-2').waitFor()
  await row.getByLabel('Hapus').click()
  await button('Ya, hapus').click()
  await row.waitFor({ state: 'hidden' })
  assert.deepEqual(errors, [])
  console.log(
    'PASS browser: responsive, reservasi, pembatalan, QR, pengambilan, pengembalian, CRUD dan unggah.',
  )
} catch (e) {
  if (page && !page.isClosed()) {
    console.error(
      page.url(),
      (await page.locator('body').innerText()).slice(-800),
    )
    await page.screenshot({ path: dir + '/error.png' })
  }
  throw e
} finally {
  await browser?.close()
  server.close()
  await db.$disconnect()
  await clean()
}
