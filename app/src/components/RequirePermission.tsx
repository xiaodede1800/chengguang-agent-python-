import type { ReactNode } from 'react'
import { usePermissions } from '@/contexts/usePermissions'
import Forbidden from '@/pages/Forbidden'

interface RequirePermissionProps {
  code: string
  children: ReactNode
}

/** 路由级权限守卫：加载中显示骨架，无权限渲染 403 页面。 */
export default function RequirePermission({ code, children }: RequirePermissionProps) {
  const { loading, hasPermission } = usePermissions()

  if (loading) {
    return (
      <div className="p-6" aria-busy="true" aria-live="polite">
        <div className="h-28 animate-pulse rounded-lg bg-muted" />
      </div>
    )
  }

  if (!hasPermission(code)) {
    return <Forbidden required={code} />
  }

  return <>{children}</>
}
