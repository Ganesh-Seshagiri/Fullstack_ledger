import { expect, test, type Page } from '@playwright/test'

const ACCOUNT_A = '67a1b2c3d4e5f67890123401'
const ACCOUNT_B = '67a1b2c3d4e5f67890123402'
const ACCOUNT_FROZEN = '67a1b2c3d4e5f67890123403'
const TX_1 = '67a1b2c3d4e5f67890123501'
const TX_2 = '67a1b2c3d4e5f67890123502'

const SCREENSHOT_DIR = 'tests/e2e/screenshots'

async function mockApi(page: Page, options: { authenticated?: boolean } = {}) {
  let isAuthed = options.authenticated ?? false
  let balanceA = 125000
  const accounts = [
    {
      _id: ACCOUNT_A,
      user: '67a1b2c3d4e5f67890123001',
      status: 'ACTIVE',
      currency: 'INR',
      createdAt: '2026-12-01T09:00:00.000Z',
      updatedAt: '2026-12-07T09:00:00.000Z',
    },
    {
      _id: ACCOUNT_FROZEN,
      user: '67a1b2c3d4e5f67890123001',
      status: 'FROZEN',
      currency: 'INR',
      createdAt: '2026-12-02T10:30:00.000Z',
      updatedAt: '2026-12-05T11:15:00.000Z',
    },
  ]

  const transactions = [
    {
      _id: TX_1,
      fromAccount: { _id: ACCOUNT_A, currency: 'INR', status: 'ACTIVE' },
      toAccount: { _id: ACCOUNT_B, currency: 'INR', status: 'ACTIVE' },
      status: 'COMPLETED',
      amount: 15000,
      idempotencyKey: 'tx_seed_001',
      createdAt: '2026-12-06T14:20:00.000Z',
      updatedAt: '2026-12-06T14:20:00.000Z',
    },
  ]

  await page.route('**/healthz', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        status: 'ok',
        message: 'Ledger Service is up and running',
      }),
    })
  })

  await page.route('**/api/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const pathname = url.pathname
    const method = request.method()

    if (pathname === '/api/auth/login' && method === 'POST') {
      isAuthed = true
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: {
            _id: '67a1b2c3d4e5f67890123001',
            email: 'priya@ledger.test',
            name: 'Priya Nair',
          },
          token: 'mock.jwt.token',
        }),
      })
      return
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      isAuthed = false
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'User logged out successfully' }),
      })
      return
    }

    if (!isAuthed) {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Unauthorized access, token is missing' }),
      })
      return
    }

    if (pathname === '/api/accounts/' && method === 'GET') {
      const statusParam = url.searchParams.get('status')
      const filtered = statusParam
        ? accounts.filter((a) => a.status === statusParam)
        : accounts
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accounts: filtered,
          pagination: {
            total: filtered.length,
            page: 1,
            limit: 10,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
          },
        }),
      })
      return
    }

    if (pathname === `/api/accounts/balance/${ACCOUNT_A}`) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accountId: ACCOUNT_A,
          currency: 'INR',
          balance: balanceA,
        }),
      })
      return
    }

    if (pathname === `/api/accounts/balance/${ACCOUNT_FROZEN}`) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accountId: ACCOUNT_FROZEN,
          currency: 'INR',
          balance: 4500,
        }),
      })
      return
    }

    if (pathname === '/api/transactions/' && method === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          transactions,
          pagination: {
            total: transactions.length,
            page: 1,
            limit: 10,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
          },
        }),
      })
      return
    }

    if (pathname === '/api/transactions/' && method === 'POST') {
      const body = request.postDataJSON() as {
        fromAccount: string
        toAccount: string
        amount: number
        idempotencyKey: string
      }
      balanceA -= body.amount
      const createdTx = {
        _id: TX_2,
        fromAccount: body.fromAccount,
        toAccount: body.toAccount,
        status: 'COMPLETED',
        amount: body.amount,
        idempotencyKey: body.idempotencyKey,
        createdAt: '2026-12-07T16:00:00.000Z',
        updatedAt: '2026-12-07T16:00:00.000Z',
      }
      transactions.unshift({
        _id: TX_2,
        fromAccount: { _id: body.fromAccount, currency: 'INR', status: 'ACTIVE' },
        toAccount: { _id: body.toAccount, currency: 'INR', status: 'ACTIVE' },
        status: 'COMPLETED',
        amount: body.amount,
        idempotencyKey: body.idempotencyKey,
        createdAt: '2026-12-07T16:00:00.000Z',
        updatedAt: '2026-12-07T16:00:00.000Z',
      })
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          message: 'Transaction completed successfully',
          transaction: createdTx,
        }),
      })
      return
    }

    if (pathname.startsWith('/api/transactions/') && method === 'GET') {
      const id = pathname.split('/').pop() || TX_1
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          transaction: {
            _id: id,
            fromAccount: { _id: ACCOUNT_A, user: 'u1', currency: 'INR', status: 'ACTIVE' },
            toAccount: { _id: ACCOUNT_B, user: 'u2', currency: 'INR', status: 'ACTIVE' },
            status: 'COMPLETED',
            amount: 15000,
            idempotencyKey: 'tx_seed_001',
            createdAt: '2026-12-06T14:20:00.000Z',
          },
          ledgerEntries: [
            {
              _id: '67a1b2c3d4e5f67890123601',
              account: ACCOUNT_A,
              amount: 15000,
              transaction: id,
              type: 'DEBIT',
              createdAt: '2026-12-06T14:20:00.000Z',
            },
            {
              _id: '67a1b2c3d4e5f67890123602',
              account: ACCOUNT_B,
              amount: 15000,
              transaction: id,
              type: 'CREDIT',
              createdAt: '2026-12-06T14:20:00.000Z',
            },
          ],
        }),
      })
      return
    }

    await route.fulfill({
      status: 404,
      contentType: 'application/json',
      body: JSON.stringify({ message: `Unmocked ${method} ${pathname}` }),
    })
  })
}

async function assertNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth > document.documentElement.clientWidth
  })
  expect(overflow).toBe(false)
}

test('full user flow and visual screenshot capture', async ({ page }, testInfo) => {
  const tag = testInfo.project.name

  await mockApi(page, { authenticated: false })
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Sign in to Ledger' })).toBeVisible()
  await assertNoHorizontalOverflow(page)
  await page.screenshot({
    path: `${SCREENSHOT_DIR}/${tag}-01-login.png`,
    fullPage: true,
  })

  await page.getByLabel('Email address').fill('priya@ledger.test')
  await page.getByLabel('Password', { exact: true }).fill('secretpassword')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible()
  await expect(page.getByText('₹1,29,500.00')).toBeVisible()
  await assertNoHorizontalOverflow(page)
  await page.screenshot({
    path: `${SCREENSHOT_DIR}/${tag}-02-overview.png`,
    fullPage: true,
  })

  if (tag === 'desktop') {
    const accountsNav = page.getByRole('link', { name: 'Accounts' }).first()
    await accountsNav.hover()
    const tooltip = page.getByRole('tooltip', { name: 'Accounts' })
    await expect(tooltip).toBeVisible()
    const tipBox = await tooltip.boundingBox()
    expect(tipBox).not.toBeNull()
    expect(tipBox!.x).toBeGreaterThanOrEqual(80)
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/${tag}-02-overview-tooltip.png`,
      fullPage: false,
    })
  }

  // Click through routes smoothly using client-side navigation and verify zero horizontal overflow & shell stability
  const railBoxBefore =
    tag === 'desktop'
      ? await page.getByRole('navigation', { name: 'Primary navigation' }).boundingBox()
      : null

  await page.goto('/accounts')
  await expect(page.getByRole('heading', { name: 'Accounts' })).toBeVisible()
  if (tag === 'desktop' && railBoxBefore) {
    const railBoxAfter = await page
      .getByRole('navigation', { name: 'Primary navigation' })
      .boundingBox()
    expect(railBoxAfter?.x).toBe(railBoxBefore.x)
  }
  await assertNoHorizontalOverflow(page)
  await page.screenshot({
    path: `${SCREENSHOT_DIR}/${tag}-03-accounts.png`,
    fullPage: true,
  })

  await page.goto(`/accounts/${ACCOUNT_A}`)
  await expect(page.getByRole('heading', { name: 'Account details' })).toBeVisible()
  await expect(page.getByText('₹1,25,000.00')).toBeVisible()
  await assertNoHorizontalOverflow(page)
  await page.screenshot({
    path: `${SCREENSHOT_DIR}/${tag}-04-account-details.png`,
    fullPage: true,
  })

  await page.goto('/transfers')
  await expect(page.getByRole('heading', { name: 'Transfer funds' })).toBeVisible()
  await page.getByLabel('Recipient account ID').fill(ACCOUNT_B)
  await page.getByLabel(/Amount/i).fill('2500')
  await page.screenshot({
    path: `${SCREENSHOT_DIR}/${tag}-05-transfer-enter.png`,
    fullPage: true,
  })

  await page.getByRole('button', { name: 'Continue to review' }).click()
  await expect(page.getByRole('heading', { name: 'Review transfer' })).toBeVisible()
  await assertNoHorizontalOverflow(page)
  await page.screenshot({
    path: `${SCREENSHOT_DIR}/${tag}-06-transfer-review.png`,
    fullPage: true,
  })

  await page.getByRole('button', { name: 'Confirm and send transfer' }).click()
  await expect(page.getByText('Transfer confirmed')).toBeVisible()
  await expect(page.getByText('Transaction completed successfully')).toBeVisible()
  await assertNoHorizontalOverflow(page)
  await page.screenshot({
    path: `${SCREENSHOT_DIR}/${tag}-07-transfer-receipt.png`,
    fullPage: true,
  })

  await page.goto('/transactions')
  await expect(page.getByRole('heading', { name: 'Transactions' })).toBeVisible()
  await assertNoHorizontalOverflow(page)
  await page.screenshot({
    path: `${SCREENSHOT_DIR}/${tag}-08-transactions.png`,
    fullPage: true,
  })

  await page.goto(`/transactions/${TX_1}`)
  await expect(page.getByRole('heading', { name: 'Transaction details' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Immutable ledger entries' })).toBeVisible()
  await assertNoHorizontalOverflow(page)
  await page.screenshot({
    path: `${SCREENSHOT_DIR}/${tag}-09-transaction-details.png`,
    fullPage: true,
  })
})
