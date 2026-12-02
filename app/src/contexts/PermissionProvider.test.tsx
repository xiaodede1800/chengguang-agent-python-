import { act, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import PermissionProvider from './PermissionProvider'
import { usePermissions } from './usePermissions'
import { authService } from '@/services/auth'
import { tokenStorage } from '@/services/api/client'
import { makeMe, OPERATOR_ROLE, VISITOR_ROLE } from '@/test/test-utils'

function PermissionProbe() {
  const { me, loading, hasPermission } = usePermissions()
  if (loading) return <span>loading</span>
  return (
    <span>
      {`${me?.username ?? 'none'}:${hasPermission('user:list') ? 'yes' : 'no'}`}
    </span>
  )
}

describe('PermissionProvider', () => {
  it('loads permissions for the current user', async () => {
    tokenStorage.set('test-token')
    vi.spyOn(authService, 'isLoggedIn').mockReturnValue(true)
    vi.spyOn(authService, 'getMe').mockResolvedValue(
      makeMe(['model:list'], { username: 'visitor', role: VISITOR_ROLE }),
    )

    render(
      <PermissionProvider>
        <PermissionProbe />
      </PermissionProvider>,
    )

    expect(await screen.findByText('visitor:no')).toBeInTheDocument()
  })

  it('refreshes permissions after a permission-denied event', async () => {
    tokenStorage.set('test-token')
    vi.spyOn(authService, 'isLoggedIn').mockReturnValue(true)
    vi.spyOn(authService, 'getMe')
      .mockResolvedValueOnce(
        makeMe(['user:list'], { username: 'operator', role: OPERATOR_ROLE }),
      )
      .mockResolvedValueOnce(
        makeMe(['model:list'], { username: 'visitor', role: VISITOR_ROLE }),
      )

    render(
      <PermissionProvider>
        <PermissionProbe />
      </PermissionProvider>,
    )

    expect(await screen.findByText('operator:yes')).toBeInTheDocument()

    await act(async () => {
      window.dispatchEvent(new Event('permission-denied'))
    })

    expect(await screen.findByText('visitor:no')).toBeInTheDocument()
  })

  it('clears permissions when there is no token', async () => {
    tokenStorage.remove()
    vi.spyOn(authService, 'isLoggedIn').mockReturnValue(false)
    const getMe = vi.spyOn(authService, 'getMe')

    render(
      <PermissionProvider>
        <PermissionProbe />
      </PermissionProvider>,
    )

    expect(await screen.findByText('none:no')).toBeInTheDocument()
    expect(getMe).not.toHaveBeenCalled()
  })
})
