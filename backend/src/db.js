import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
export const db = new PrismaClient()
export function check(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { http: status })
}
export const person = { user_id: true, full_name: true, nim_nip: true }
export const policy = (client) =>
  client.settings.findUniqueOrThrow({ where: { id: 1 } })
