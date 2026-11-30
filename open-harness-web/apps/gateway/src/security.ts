import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto'
const cost = { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 }
function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => scrypt(password, salt, 64, cost, (error, key) => error ? reject(error) : resolve(key)))
}
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('base64url')
  const key = await derive(password, salt)
  return ['scrypt', '1', salt, key.toString('base64url')].join('$')
}
export async function verifyPassword(password: string, hash: string) {
  const [algorithm, version, salt, key] = hash.split('$')
  if (algorithm !== 'scrypt' || version !== '1' || !salt || !key) return false
  const expected = Buffer.from(key, 'base64url')
  const actual = await derive(password, salt)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}
export const opaqueToken = () => randomBytes(32).toString('base64url')
export const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex')
export function safeEqual(a: string | undefined, b: string) {
  if (!a || a.length > 256) return false
  const actual = Buffer.from(a), expected = Buffer.from(b)
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}
