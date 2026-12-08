'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createAccount, getAccountBalance } from '../../api/endpoints'
import type { Account } from '../../types/api'
import { Banner } from '../ui/Banner'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'

interface CreateAccountDialogProps {
  open: boolean
  onClose: () => void
  onCreated: (account: Account) => void
}

export function CreateAccountDialog({
  open,
  onClose,
  onCreated,
}: CreateAccountDialogProps) {
  const queryClient = useQueryClient()

  const mutation = useMutation({
    mutationFn: async () => {
      const response = await createAccount()
      await queryClient.invalidateQueries({ queryKey: ['accounts'] })
      try {
        await queryClient.fetchQuery({
          queryKey: ['account-balance', response.account._id],
          queryFn: ({ signal }) => getAccountBalance(response.account._id, signal),
          staleTime: 0,
        })
      } catch {
        // Account creation succeeded; balance fetch failure will be shown in the table
      }
      return response.account
    },
    onSuccess: (account) => {
      onCreated(account)
      onClose()
    },
  })

  function handleClose() {
    if (mutation.isPending) return
    mutation.reset()
    onClose()
  }

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      disableClose={mutation.isPending}
      title="Create ledger account"
      description="Create a new ledger account associated with your authenticated profile."
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button
            variant="primary"
            loading={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? 'Creating account…' : 'Create account'}
          </Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <p className="type-compact" style={{ color: 'var(--color-muted)' }}>
          The backend assigns account defaults automatically:
        </p>
        <dl
          style={{
            margin: 0,
            padding: '12px 14px',
            borderRadius: 'var(--radius-tile)',
            backgroundColor: 'var(--color-surface-well)',
            border: '1px solid var(--color-hairline)',
            display: 'grid',
            gridTemplateColumns: '110px 1fr',
            gap: '8px 12px',
            fontSize: '14px',
          }}
        >
          <dt style={{ color: 'var(--color-muted)' }}>Currency</dt>
          <dd style={{ margin: 0, fontWeight: 500, color: 'var(--color-ink)' }}>INR (₹)</dd>
          <dt style={{ color: 'var(--color-muted)' }}>Initial status</dt>
          <dd style={{ margin: 0, fontWeight: 500, color: 'var(--color-ink)' }}>ACTIVE</dd>
          <dt style={{ color: 'var(--color-muted)' }}>Initial balance</dt>
          <dd
            className="tabular-nums"
            style={{ margin: 0, fontWeight: 500, color: 'var(--color-ink)' }}
          >
            ₹0.00 (derived from ledger)
          </dd>
        </dl>

        {mutation.isError && (
          <Banner tone="error" title="Could not create account">
            {mutation.error instanceof Error
              ? mutation.error.message
              : 'An unexpected error occurred while creating the account.'}
          </Banner>
        )}
      </div>
    </Dialog>
  )
}
