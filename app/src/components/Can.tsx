import type { ReactNode } from 'react'
import { usePermissions } from '@/contexts/usePermissions'

interface CanProps {
  code: string
  children: ReactNode
  fallback?: ReactNode
}

/** 按钮级权限渲染：无权限时不渲染 children。 */
export default function Can({ code, children, fallback = null }: CanProps) {
  const { hasPermission } = usePermissions()
  return <>{hasPermission(code) ? children : fallback}</>
}
