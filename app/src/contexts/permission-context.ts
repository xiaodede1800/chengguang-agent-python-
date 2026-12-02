import { createContext } from 'react'
import type { MeResponse } from '@/services/api/auth'

export interface PermissionContextValue {
  me: MeResponse | null
  permissions: string[]
  loading: boolean
  hasPermission: (code: string) => boolean
  refresh: () => Promise<void>
}

export const PermissionContext = createContext<PermissionContextValue | null>(null)
