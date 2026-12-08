import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { createAppQueryClient } from '../../src/app/queryClient'
import { SessionProvider } from '../../src/hooks/useSession'
import { TransferPage } from '../../src/features/transfers/TransferPage'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/transfers',
  useParams: () => ({}),
}))

const ACCOUNT_A = '67a1b2c3d4e5f67890123401'
const ACCOUNT_B = '67a1b2c3d4e5f67890123402'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function renderTransferPage() {
  const client = createAppQueryClient({ disableRetry: true })
  return render(
    <QueryClientProvider client={client}>
      <SessionProvider>
        <TransferPage />
      </SessionProvider>
    </QueryClientProvider>,
  )
}

describe('TransferPage 3-stage workflow and idempotency retry', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('preserves the exact idempotencyKey when retrying an unconfirmed transfer', async () => {
    const user = userEvent.setup()
    const capturedKeys: string[] = []
    let transferAttempts = 0

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString()

      if (url.startsWith('/api/accounts/balance/')) {
        return jsonResponse({ accountId: ACCOUNT_A, currency: 'INR', balance: 5000 })
      }
      if (url.startsWith('/api/accounts/')) {
        return jsonResponse({
          accounts: [
            { _id: ACCOUNT_A, user: 'u1', status: 'ACTIVE', currency: 'INR' },
          ],
          pagination: {
            total: 1,
            page: 1,
            limit: 100,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
          },
        })
      }
      if (url === '/api/transactions/' && init?.method === 'POST') {
        const body = JSON.parse(String(init.body)) as { idempotencyKey: string }
        capturedKeys.push(body.idempotencyKey)
        transferAttempts += 1
        if (transferAttempts === 1) {
          throw new TypeError('Failed to fetch')
        }
        return jsonResponse(
          {
            message: 'Transaction completed successfully',
            transaction: {
              _id: '67a1b2c3d4e5f67890123999',
              fromAccount: ACCOUNT_A,
              toAccount: ACCOUNT_B,
              status: 'COMPLETED',
              amount: 1200,
              idempotencyKey: body.idempotencyKey,
              createdAt: '2026-12-07T10:00:00.000Z',
            },
          },
          201,
        )
      }
      return jsonResponse({ message: 'Not mocked' }, 404)
    })

    renderTransferPage()

    await waitFor(() => {
      expect(screen.getByText('₹5,000.00')).toBeInTheDocument()
    })

    await user.type(screen.getByLabelText(/Recipient account ID/i), ACCOUNT_B)
    await user.type(screen.getByLabelText(/Amount/i), '1200')
    await user.click(screen.getByRole('button', { name: /Continue to review/i }))

    expect(screen.getByRole('heading', { name: /Review transfer/i })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Confirm and send transfer/i }))

    await waitFor(() => {
      expect(screen.getByText(/Transfer outcome unconfirmed/i)).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /Retry with same key/i }))

    await waitFor(() => {
      expect(
        screen.getAllByText('Transaction completed successfully').length,
      ).toBeGreaterThanOrEqual(1)
    })

    expect(capturedKeys).toHaveLength(2)
    expect(capturedKeys[0]).toBe(capturedKeys[1])
  })
})
