import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiClient, tokenStorage } from './client'

function mockResponse(status: number, body: unknown): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
  } as Response
}

describe('apiClient error contract', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('clears token and user on 401', async () => {
    window.history.replaceState(null, '', '/login')
    tokenStorage.set('test-token')
    localStorage.setItem('user', JSON.stringify({ id: 1 }))
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(mockResponse(401, { code: 40100, message: '未登录' })),
    )

    await expect(apiClient.get('/users/search')).rejects.toThrow('登录已过期')
    expect(tokenStorage.get()).toBeNull()
    expect(localStorage.getItem('user')).toBeNull()
  })

  it('dispatches permission-denied on 403', async () => {
    const handler = vi.fn()
    window.addEventListener('permission-denied', handler)
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        mockResponse(403, { code: 40300, message: '无权限执行该操作' }),
      ),
    )

    await expect(apiClient.get('/users/search')).rejects.toThrow('无权限执行该操作')
    expect(handler).toHaveBeenCalledTimes(1)

    window.removeEventListener('permission-denied', handler)
  })

  it('returns the data field on success', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        mockResponse(200, { code: 200, message: 'success', data: { total: 3 } }),
      ),
    )

    await expect(apiClient.get<{ total: number }>('/users/search')).resolves.toEqual({
      total: 3,
    })
  })
})
