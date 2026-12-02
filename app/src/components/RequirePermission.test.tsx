import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import RequirePermission from './RequirePermission'
import PermissionProvider from '@/contexts/PermissionProvider'
import { authService } from '@/services/auth'
import { tokenStorage } from '@/services/api/client'
import { makeMe, VISITOR_ROLE } from '@/test/test-utils'

function renderGuarded(permissions: string[]) {
  tokenStorage.set('test-token')
  vi.spyOn(authService, 'isLoggedIn').mockReturnValue(true)
  vi.spyOn(authService, 'getMe').mockResolvedValue(
    makeMe(permissions, { username: 'visitor', role: VISITOR_ROLE }),
  )
  return render(
    <MemoryRouter>
      <PermissionProvider>
        <RequirePermission code="user:list">
          <div>secret-panel</div>
        </RequirePermission>
      </PermissionProvider>
    </MemoryRouter>,
  )
}

describe('RequirePermission', () => {
  it('renders the page when the permission is granted', async () => {
    renderGuarded(['user:list'])

    expect(await screen.findByText('secret-panel')).toBeInTheDocument()
  })

  it('renders the 403 page when the permission is missing', async () => {
    renderGuarded(['model:list'])

    expect(await screen.findByText('没有访问权限')).toBeInTheDocument()
    expect(screen.queryByText('secret-panel')).not.toBeInTheDocument()
  })
})
