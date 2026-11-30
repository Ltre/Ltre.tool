import { hashPassword } from '../../apps/gateway/src/security.js'
import type { PlatformStore } from '../../apps/gateway/src/store.js'
/** Isolated test identities only; never loaded by application startup. */
export const fixturePassword = 'R02-fixture-only-2026'
let hashes: Promise<string[]> | null = null
export async function seedIdentities(store: PlatformStore) {
  hashes ??= (async () => [await hashPassword(fixturePassword), await hashPassword(fixturePassword), await hashPassword(fixturePassword)])()
  const values = await hashes
  const admin = store.initialize('maintainer', values[0]!, 'family-workbench')
  const alice = store.addMember('alice', values[1]!)
  const bob = store.addMember('bob', values[2]!)
  return { admin, alice, bob }
}
