import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import Can from './Can'
import PermissionProvider from '@/contexts/PermissionProvider'
import { usePermissions } from '@/contexts/usePermissions'
import { authService } from '@/services/auth'
import { tokenStorage } from '@/services/api/client'
import { makeMe, VISITOR_ROLE } from '@/test/test-utils'

function ReadyProbe() {
  const { loading } = usePermissions()
  return <span>{loading ? 'loading' : 'ready'}</span>
}

function renderWithPermissions(ui: ReactNode, permissions: string[]) {
  tokenStorage.set('test-token')
  vi.spyOn(authService, 'isLoggedIn').mockReturnValue(true)
  vi.spyOn(authService, 'getMe').mockResolvedValue(
    makeMe(permissions, { username: 'visitor', role: VISITOR_ROLE }),
  )
  return render(
    <MemoryRouter>
      <PermissionProvider>
        <ReadyProbe />
        {ui}
      </PermissionProvider>
    </MemoryRouter>,
  )
}

describe('Can', () => {
  it('renders children when the permission is granted', async () => {
    renderWithPermissions(
      <Can code="model:list">
        <button>visible</button>
      </Can>,
      ['model:list'],
    )

    expect(await screen.findByText('ready')).toBeInTheDocument()
    expect(screen.getByText('visible')).toBeInTheDocument()
  })

  it('hides children when the permission is missing', async () => {
    renderWithPermissions(
      <Can code="user:list">
        <button>hidden</button>
      </Can>,
      ['model:list'],
    )

    expect(await screen.findByText('ready')).toBeInTheDocument()
    expect(screen.queryByText('hidden')).not.toBeInTheDocument()
  })
})
