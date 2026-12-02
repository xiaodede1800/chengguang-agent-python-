import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { authService } from '@/services/auth'
import type { MeResponse } from '@/services/api/auth'
import { hasPermission as checkPermission } from '@/lib/permissions'
import { PermissionContext } from './permission-context'

interface PermissionProviderProps {
  children: ReactNode
}

export default function PermissionProvider({ children }: PermissionProviderProps) {
  const [me, setMe] = useState<MeResponse | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!authService.isLoggedIn()) {
      setMe(null)
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      setMe(await authService.getMe())
    } catch {
      setMe(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    const handlePermissionDenied = () => {
      void refresh()
    }
    window.addEventListener('permission-denied', handlePermissionDenied)
    return () => window.removeEventListener('permission-denied', handlePermissionDenied)
  }, [refresh])

  const permissions = useMemo(() => me?.permissions ?? [], [me])

  const value = useMemo(
    () => ({
      me,
      permissions,
      loading,
      hasPermission: (code: string) => checkPermission(permissions, code),
      refresh,
    }),
    [me, permissions, loading, refresh],
  )

  return <PermissionContext.Provider value={value}>{children}</PermissionContext.Provider>
}
