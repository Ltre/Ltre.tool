import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, openSync, closeSync } from 'node:fs'
import { dirname } from 'node:path'
import { randomUUID } from 'node:crypto'
import { opaqueToken, tokenHash } from './security.js'
import type { Site, WebUser, WebSession, AdminSettings } from '../../../packages/contracts/src/index.js'

interface UserRow extends WebUser { password_hash: string; status: string }
export interface Identity { user: WebUser; csrf: string; tokenDigest: string }
export class PlatformStore {
  readonly db: DatabaseSync
  constructor(readonly filename: string) {
    if (filename !== ':memory:') {
      mkdirSync(dirname(filename), { recursive: true, mode: 0o700 })
      const fd = openSync(filename, 'a', 0o600); closeSync(fd)
    }
    this.db = new DatabaseSync(filename)
    if (Number(this.db.prepare('PRAGMA user_version').get()?.user_version) > 1) { this.db.close(); throw new Error('UNSUPPORTED_DATABASE_VERSION') }
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA synchronous=FULL;')
    this.db.exec(`
      BEGIN IMMEDIATE;
      CREATE TABLE IF NOT EXISTS web_users (
        id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('member','admin')), status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS auth_sessions (
        token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES web_users(id),
        site TEXT NOT NULL CHECK(site IN ('member','admin')), csrf_token TEXT NOT NULL, expires_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS auth_sessions_expiry ON auth_sessions(expires_at);
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES web_users(id), local_seq INTEGER NOT NULL,
        title TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending_native', thread_id TEXT,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(owner_id,local_seq)
      );
      CREATE INDEX IF NOT EXISTS sessions_owner ON sessions(owner_id,updated_at);
      CREATE TABLE IF NOT EXISTS settings (
        name TEXT PRIMARY KEY, value TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1, locked INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS login_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS audit_events (
        id TEXT PRIMARY KEY, actor_id TEXT, action TEXT NOT NULL, object_id TEXT, created_at TEXT NOT NULL
      );
      PRAGMA user_version=1;
      COMMIT;
    `)
  }
  close() { this.db.close() }
  isInitialized() { return Boolean(this.db.prepare("SELECT 1 FROM web_users WHERE role='admin' LIMIT 1").get()) }
  findUser(username: string) { return this.db.prepare('SELECT id, username, role, status, password_hash FROM web_users WHERE username=?').get(username) as UserRow | undefined }
  publicUser(row: UserRow): WebUser { return { id: row.id, username: row.username, role: row.role } }
  private atomic<T>(work: () => T): T {
    this.db.exec('BEGIN IMMEDIATE')
    try { const result = work(); this.db.exec('COMMIT'); return result } catch (error) { this.db.exec('ROLLBACK'); throw error }
  }
  initialize(username: string, passwordHash: string, clientName: string) {
    return this.atomic(() => {
      if (this.isInitialized()) throw new Error('ALREADY_INITIALIZED')
      const user = this.addUser(username, passwordHash, 'admin')
      this.db.prepare('INSERT INTO settings(name,value) VALUES(?,?)').run('clientInfo.name', clientName)
      return user
    })
  }
  addMember(username: string, passwordHash: string) {
    if (!this.isInitialized()) throw new Error('SETUP_REQUIRED')
    return this.atomic(() => this.addUser(username, passwordHash, 'member'))
  }
  private addUser(username: string, passwordHash: string, role: WebUser['role']) {
    const id = randomUUID(), created = new Date().toISOString()
    this.db.prepare('INSERT INTO web_users(id,username,password_hash,role,created_at) VALUES(?,?,?,?,?)').run(id, username, passwordHash, role, created)
    this.audit(null, role === 'admin' ? 'maintenance.platform.initialize' : 'maintenance.user.create', id)
    return { id, username, role }
  }
  audit(actor: string | null, action: string, object: string) {
    this.db.prepare('INSERT INTO audit_events(id,actor_id,action,object_id,created_at) VALUES(?,?,?,?,?)').run(randomUUID(), actor, action, object, new Date().toISOString())
  }
  reserveLogin(site: Site, ip: string, username: string, now = Date.now()) {
    return this.atomic(() => {
      this.db.prepare('DELETE FROM login_limits WHERE expires_at<=?').run(now)
      const keys = [{ key: tokenHash(site + ':ip:' + ip), max: 30 }, { key: tokenHash(site + ':user:' + username), max: 5 }]
      for (const { key, max } of keys) {
        const row = this.db.prepare('SELECT count FROM login_limits WHERE key=?').get(key)
        if (row && Number(row.count) >= max) return false
      }
      for (const { key } of keys) this.db.prepare('INSERT INTO login_limits(key,count,expires_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1').run(key, now + 15 * 60_000)
      return true
    })
  }
  loginSucceeded(site: Site, username: string) {
    this.db.prepare('DELETE FROM login_limits WHERE key=?').run(tokenHash(site + ':user:' + username))
  }
  createLogin(userId: string, site: Site) {
    const token = opaqueToken(), csrf = opaqueToken()
    this.db.prepare('DELETE FROM auth_sessions WHERE expires_at<=?').run(Date.now())
    this.db.prepare('INSERT INTO auth_sessions(token_hash,user_id,site,csrf_token,expires_at) VALUES(?,?,?,?,?)').run(tokenHash(token), userId, site, csrf, Date.now() + 8 * 60 * 60_000)
    return { token, csrf }
  }
  identity(token: string | undefined, site: Site): Identity | null {
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null
    const row = this.db.prepare(`SELECT u.id,u.username,u.role,a.csrf_token FROM auth_sessions a
      JOIN web_users u ON u.id=a.user_id WHERE a.token_hash=? AND a.site=? AND a.expires_at>? AND u.status='active'`).get(tokenHash(token), site, Date.now())
    if (!row || (site === 'admin' && row.role !== 'admin')) return null
    return { user: { id: String(row.id), username: String(row.username), role: row.role as WebUser['role'] }, csrf: String(row.csrf_token), tokenDigest: tokenHash(token) }
  }
  revoke(token: string | undefined, site: Site) { if (token) this.db.prepare('DELETE FROM auth_sessions WHERE token_hash=? AND site=?').run(tokenHash(token), site) }
  private sessionDto(row: Record<string, unknown>): WebSession {
    return { id: String(row.id), title: String(row.title), status: 'pending_native', harness: 'codex', nativeThreadId: null, createdAt: String(row.created_at), updatedAt: String(row.updated_at) }
  }
  listSessions(owner: string) { return this.db.prepare('SELECT id,title,created_at,updated_at FROM sessions WHERE owner_id=? ORDER BY updated_at DESC,id DESC LIMIT 100').all(owner).map(row => this.sessionDto(row)) }
  getSession(id: string, owner: string) {
    const row = this.db.prepare('SELECT id,title,created_at,updated_at FROM sessions WHERE id=? AND owner_id=?').get(id, owner)
    return row ? this.sessionDto(row) : null
  }
  createSession(owner: string, title: string) {
    return this.atomic(() => {
      const row = this.db.prepare('SELECT COALESCE(MAX(local_seq),0)+1 AS next FROM sessions WHERE owner_id=?').get(owner)
      const id = randomUUID(), now = new Date().toISOString()
      this.db.prepare('INSERT INTO sessions(id,owner_id,local_seq,title,created_at,updated_at) VALUES(?,?,?,?,?,?)').run(id, owner, Number(row?.next), title, now, now)
      return this.getSession(id, owner)!
    })
  }
  settings(): AdminSettings {
    const row = this.db.prepare('SELECT value,revision,locked FROM settings WHERE name=?').get('clientInfo.name')
    return { clientName: String(row?.value ?? ''), revision: Number(row?.revision ?? 0), locked: Boolean(row?.locked) }
  }
  updateSettings(actor: string, value: string, revision: number) {
    return this.atomic(() => {
      const current = this.settings()
      if (current.locked || current.revision !== revision) return null
      this.db.prepare('UPDATE settings SET value=?,revision=revision+1 WHERE name=?').run(value, 'clientInfo.name')
      this.audit(actor, 'settings.clientName.update', 'clientInfo.name')
      return this.settings()
    })
  }
}
