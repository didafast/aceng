import { Router } from 'express'
import { db, policy, check } from '../db.js'
import { admin, student, access } from '../auth.js'
import * as v from '../validators.js'
import {
  reserve,
  usage,
  active,
  relations,
  expire,
  change,
  jakartaDay,
} from '../services/circulation.js'

const router = Router()
router.use(access(), async (req, res, next) => {
  await expire()
  next()
})
router.get('/quota', student, async (req, res) =>
  res.json({
    ...(await policy(db)),
    used: await usage(db, req.user.user_id),
    now: new Date(),
  }),
)
router.post('/reservations', student, async (req, res) =>
  res
    .status(201)
    .json(await reserve(req.user.user_id, v.reservation.parse(req.body))),
)
const owner = (req) =>
  req.user.role === 'admin' ? {} : { user_id: req.user.user_id }
router.get('/reservations', async (req, res) => {
  const { status, q, page, limit } = v.history.parse(req.query)
  const match = { contains: q, mode: 'insensitive' }
  const where = {
    ...owner(req),
    status:
      status === 'active'
        ? { in: active }
        : status === 'closed'
          ? { notIn: active }
          : status,
    ...(q && {
      OR: [
        { booking_code: match },
        { book: { title: match } },
        { user: { nim_nip: match } },
        { user: { full_name: match } },
      ],
    }),
  }
  const [items, total] = await db.$transaction([
    db.reservation.findMany({
      where,
      include: relations,
      take: limit,
      skip: (page - 1) * limit,
      orderBy: { updated_at: 'desc' },
    }),
    db.reservation.count({ where }),
  ])
  res.json({ items, total, limit, page })
})
router.get('/reservations/:code', async (req, res) => {
  res.json(
    await db.reservation.findFirstOrThrow({
      where: { ...owner(req), booking_code: v.code.parse(req.params.code) },
      include: relations,
    }),
  )
})
for (const [action, target] of Object.entries({
  confirm: 'confirmed',
  cancel: 'cancelled',
  return: 'returned',
})) {
  router.post(
    '/reservations/:code/' + action,
    action === 'cancel' ? student : admin,
    async (req, res) => {
      const nim =
        action === 'confirm' ? v.confirm.parse(req.body).nim_nip : undefined
      const result = await change(
        v.code.parse(req.params.code),
        target,
        req.user.user_id,
        nim,
      )
      check(result.status === target, 'Tiket sudah kedaluwarsa.', 409)
      res.json(result)
    },
  )
}
router.get('/dashboard', admin, async (req, res) => {
  const counts = await db.reservation.groupBy({ by: ['status'], _count: true })
  const recent = await db.reservation.findMany({
    orderBy: { updated_at: 'desc' },
    include: relations,
    take: 5,
  })
  const days = Array.from({ length: 7 }, (_, i) =>
    jakartaDay(new Date(Date.now() - (6 - i) * 86400000)),
  )
  const from = new Date(days[0] + 'T00:00:00+07:00')
  const events = await db.reservation.findMany({
    where: {
      OR: [
        { reserved_at: { gte: from } },
        { confirmed_at: { gte: from } },
        { returned_at: { gte: from } },
      ],
    },
    select: { reserved_at: true, confirmed_at: true, returned_at: true },
  })
  const chart = days.map((day) => ({
    day,
    values: ['reserved_at', 'confirmed_at', 'returned_at'].map(
      (k) => events.filter((e) => e[k] && jakartaDay(e[k]) === day).length,
    ),
  }))
  res.json({
    recent,
    chart,
    counts: Object.fromEntries(counts.map((c) => [c.status, c._count])),
  })
})
export default router
