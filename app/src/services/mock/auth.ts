import type {
  CaptchaResponse,
  LoginRequest,
  MeResponse,
  MeRole,
  TokenResponse,
} from '../api/auth'
import { tokenStorage } from '../api/client'

const ADMIN_ROLE: MeRole = { id: 1, code: 'admin', name: '管理员' }
const OPERATOR_ROLE: MeRole = { id: 2, code: 'operator', name: '运营人员' }
const VISITOR_ROLE: MeRole = { id: 3, code: 'visitor', name: '访客' }

const VISITOR_PERMISSIONS = [
  'provider:list',
  'model:list',
  'prompt:list',
  'knowledge:list',
  'tool:list',
  'agent:list',
]

const OPERATOR_PERMISSIONS = [
  'user:list',
  'role:list',
  'permission:list',
  'provider:list',
  'provider:create',
  'provider:update',
  'provider:test',
  'model:list',
  'model:create',
  'model:update',
  'model:test',
  'prompt:list',
  'prompt:create',
  'prompt:update',
  'prompt:publish',
  'knowledge:list',
  'knowledge:create',
  'knowledge:update',
  'knowledge:upload',
  'knowledge:test',
  'tool:list',
  'tool:create',
  'tool:update',
  'tool:toggle',
  'tool:test',
  'agent:list',
  'agent:create',
  'agent:update',
  'agent:execute',
  'agent:publish',
]

interface MockIdentity {
  roles: MeRole[]
  permissions: string[]
  is_superuser: boolean
}

/**
 * Mock 登录身份约定：
 * - visitor  → 访客，只读业务模块
 * - operator → 运营人员，可维护业务资源
 * - 其他用户名（含 admin）→ 管理员，权限为 ["*"]
 */
function identityFor(username: string): MockIdentity {
  const name = username.trim().toLowerCase()
  if (name === 'visitor') {
    return { roles: [VISITOR_ROLE], permissions: VISITOR_PERMISSIONS, is_superuser: false }
  }
  if (name === 'operator') {
    return { roles: [OPERATOR_ROLE], permissions: OPERATOR_PERMISSIONS, is_superuser: false }
  }
  return { roles: [ADMIN_ROLE], permissions: ['*'], is_superuser: true }
}

interface StoredMockUser {
  id: number
  username: string
  email: string
  is_active: boolean
}

function readStoredUser(): StoredMockUser {
  const raw = localStorage.getItem('user')
  if (raw) {
    try {
      return JSON.parse(raw) as StoredMockUser
    } catch {
      // fall through to default
    }
  }
  return { id: 1, username: 'admin', email: 'admin@example.com', is_active: true }
}

export const mockAuthService = {
  async getCaptcha(): Promise<CaptchaResponse> {
    await new Promise((r) => setTimeout(r, 200))
    // 返回一个固定 key，mock 模式下登录时不校验验证码
    return { key: 'mock-captcha-key', image: '' }
  },

  async login(data: LoginRequest): Promise<TokenResponse> {
    await new Promise((r) => setTimeout(r, 800))
    if (!data.username || !data.password) throw new Error('请输入用户名和密码')
    const identity = identityFor(data.username)
    const token = 'mock-token-' + Date.now()
    tokenStorage.set(token)
    localStorage.setItem(
      'user',
      JSON.stringify({
        id: 1,
        username: data.username,
        email: `${data.username}@example.com`,
        is_active: true,
        is_superuser: identity.is_superuser,
        roles: identity.roles,
      }),
    )
    return { access_token: token, token_type: 'bearer' }
  },

  async getMe(): Promise<MeResponse> {
    await new Promise((r) => setTimeout(r, 120))
    const stored = readStoredUser()
    const identity = identityFor(stored.username)
    const user = {
      ...stored,
      is_superuser: identity.is_superuser,
      roles: identity.roles,
    }
    localStorage.setItem('user', JSON.stringify(user))
    return { ...user, permissions: identity.permissions }
  },

  logout() {
    tokenStorage.remove()
    localStorage.removeItem('user')
  },

  isLoggedIn(): boolean {
    return !!tokenStorage.get()
  },
}
