import { describe, expect, it } from 'vitest'
import { mockAuthService } from './auth'

const login = (username: string) =>
  mockAuthService.login({
    username,
    password: '123456',
    captcha_key: 'mock-captcha-key',
    captcha_code: '1234',
  })

describe('mockAuthService identities', () => {
  it('gives visitors read-only business permissions', async () => {
    await login('visitor')
    const me = await mockAuthService.getMe()

    expect(me.roles[0].code).toBe('visitor')
    expect(me.is_superuser).toBe(false)
    expect(me.permissions).toContain('model:list')
    expect(me.permissions).toContain('agent:list')
    expect(me.permissions).not.toContain('user:list')
    expect(me.permissions).not.toContain('agent:create')
  })

  it('gives operators user read access and business write access', async () => {
    await login('operator')
    const me = await mockAuthService.getMe()

    expect(me.roles[0].code).toBe('operator')
    expect(me.permissions).toContain('user:list')
    expect(me.permissions).toContain('agent:create')
    expect(me.permissions).toContain('knowledge:upload')
    expect(me.permissions).not.toContain('user:delete')
    expect(me.permissions).not.toContain('agent:delete')
  })

  it('gives admins the global permission marker', async () => {
    await login('admin')
    const me = await mockAuthService.getMe()

    expect(me.roles[0].code).toBe('admin')
    expect(me.is_superuser).toBe(true)
    expect(me.permissions).toEqual(['*'])
  })

  it('defaults unknown users to the admin identity', async () => {
    await login('someone-else')
    const me = await mockAuthService.getMe()

    expect(me.is_superuser).toBe(true)
    expect(me.permissions).toEqual(['*'])
  })
})
