import type { MeResponse, MeRole } from '@/services/api/auth'

export const ADMIN_ROLE: MeRole = { id: 1, code: 'admin', name: '管理员' }
export const OPERATOR_ROLE: MeRole = { id: 2, code: 'operator', name: '运营人员' }
export const VISITOR_ROLE: MeRole = { id: 3, code: 'visitor', name: '访客' }

export function makeMe(
  permissions: string[],
  options: {
    username?: string
    role?: MeRole
    isSuperuser?: boolean
  } = {},
): MeResponse {
  const role = options.role ?? VISITOR_ROLE
  return {
    id: 1,
    username: options.username ?? role.code,
    email: `${options.username ?? role.code}@example.com`,
    is_active: true,
    is_superuser: options.isSuperuser ?? false,
    roles: [role],
    permissions,
  }
}
