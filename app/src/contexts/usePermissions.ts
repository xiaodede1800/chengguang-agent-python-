import { useContext } from 'react'
import { PermissionContext } from './permission-context'

export function usePermissions() {
  const context = useContext(PermissionContext)
  if (!context) {
    throw new Error('usePermissions 必须在 PermissionProvider 内使用')
  }
  return context
}
