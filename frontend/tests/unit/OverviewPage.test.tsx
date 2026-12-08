import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { createAppQueryClient } from '../../src/app/queryClient'
import { SessionProvider } from '../../src/hooks/useSession'
import { OverviewPage } from '../../src/features/accounts/OverviewPage'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/',
  useParams: () => ({}),
}))

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('OverviewPage partial balance handling', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('groups balances by currency and marks totals partial when one balance fails', async () => {
    const ACC_1 = '67a1b2c3d4e5f67890123401'
    const ACC_2 = '67a1b2c3d4e5f67890123402'

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString()

      if (url === `/api/accounts/balance/${ACC_1}`) {
        return jsonResponse({ accountId: ACC_1, currency: 'INR', balance: 25000 })
      }
      if (url === `/api/accounts/balance/${ACC_2}`) {
        return jsonResponse({ message: 'Balance lookup failed' }, 500)
      }
      if (url.startsWith('/api/accounts/')) {
        return jsonResponse({
          accounts: [
            { _id: ACC_1, user: 'u1', status: 'ACTIVE', currency: 'INR' },
            { _id: ACC_2, user: 'u1', status: 'ACTIVE', currency: 'INR' },
          ],
          pagination: {
            total: 2,
            page: 1,
            limit: 20,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
          },
        })
      }
      if (url.startsWith('/api/transactions/')) {
        return jsonResponse({
          transactions: [],
          pagination: {
            total: 0,
            page: 1,
            limit: 5,
            totalPages: 0,
            hasNextPage: false,
            hasPrevPage: false,
          },
        })
      }
      return jsonResponse({ status: 'ok', message: 'ok' })
    })

    const client = createAppQueryClient({ disableRetry: true })
    render(
      <QueryClientProvider client={client}>
        <SessionProvider>
          <OverviewPage />
        </SessionProvider>
      </QueryClientProvider>,
    )

    await waitFor(() => {
      expect(screen.getByText(/Partial balance availability/i)).toBeInTheDocument()
    })

    expect(
      screen.getByText(/Partial total \(1 of 2 INR accounts resolved\)/i),
    ).toBeInTheDocument()
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThanOrEqual(1)
  })
})
