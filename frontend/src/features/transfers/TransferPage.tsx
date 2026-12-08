'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, RefreshCw } from 'lucide-react'
import { ApiError } from '../../api/client'
import { createTransfer } from '../../api/endpoints'
import { TransactionReceipt } from '../../components/financial/TransactionReceipt'
import { Banner } from '../../components/ui/Banner'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Input, Select } from '../../components/ui/FormField'
import { Skeleton } from '../../components/ui/Skeleton'
import { useAccountsWithBalances } from '../../hooks/useAccountsWithBalances'
import { useSession } from '../../hooks/useSession'
import type { SessionReceipt, TransferRequest } from '../../types/api'
import {
  createIdempotencyKey,
  formatCurrency,
  formatShortId,
  roundCurrencyAmount,
} from '../../utils/format'
import { transferFormSchema, type TransferFormValues } from './transferSchema'
import styles from './TransferPage.module.css'

type TransferStage = 'enter' | 'review' | 'processing' | 'unconfirmed' | 'receipt'

interface PendingTransferIntent {
  payload: TransferRequest
  currency: string
}

export function TransferPage() {
  const searchParams = useSearchParams()
  const preselectedFrom = searchParams.get('from') || ''
  const queryClient = useQueryClient()
  const { recordSessionReceipt } = useSession()

  const {
    accountsQuery,
    accounts,
    balancesById,
    refreshSingleBalance,
  } = useAccountsWithBalances({ page: 1, limit: 100 })

  const [stage, setStage] = useState<TransferStage>('enter')
  const [intent, setIntent] = useState<PendingTransferIntent | null>(null)
  const [receipt, setReceipt] = useState<SessionReceipt | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [unconfirmedReason, setUnconfirmedReason] = useState<string | null>(null)

  const inFlightRef = useRef(false)

  const activeAccounts = useMemo(
    () => accounts.filter((acc) => acc.status === 'ACTIVE'),
    [accounts],
  )

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    reset,
    formState: { errors },
  } = useForm<TransferFormValues>({
    resolver: zodResolver(transferFormSchema),
    defaultValues: {
      fromAccount: preselectedFrom,
      toAccount: '',
      amountInput: '',
    },
  })

  const selectedFromId = watch('fromAccount')

  useEffect(() => {
    if (activeAccounts.length === 0) return
    const currentIsActive = activeAccounts.some((a) => a._id === selectedFromId)
    if (!currentIsActive) {
      const preferred =
        activeAccounts.find((a) => a._id === preselectedFrom) ?? activeAccounts[0]
      if (preferred) {
        setValue('fromAccount', preferred._id)
      }
    }
  }, [activeAccounts, preselectedFrom, selectedFromId, setValue])

  const selectedAccount = accounts.find((a) => a._id === selectedFromId)
  const selectedBalanceEntry = selectedFromId ? balancesById[selectedFromId] : undefined

  function handleContinueToReview(values: TransferFormValues) {
    setSubmitError(null)

    if (!selectedAccount) {
      setError('fromAccount', { message: 'Select an available source account.' })
      return
    }

    if (selectedAccount.status !== 'ACTIVE') {
      setError('fromAccount', {
        message: `Account is ${selectedAccount.status}. Only ACTIVE accounts can send funds.`,
      })
      return
    }

    if (
      !selectedBalanceEntry ||
      selectedBalanceEntry.status !== 'success' ||
      !selectedBalanceEntry.data
    ) {
      setError('fromAccount', {
        message: 'Available balance could not be verified. Refresh balance before transferring.',
      })
      return
    }

    const numericAmount = roundCurrencyAmount(Number(values.amountInput))
    if (numericAmount > selectedBalanceEntry.data.balance) {
      setError('amountInput', {
        message: `Insufficient balance. Available balance is ${formatCurrency(selectedBalanceEntry.data.balance, selectedAccount.currency)}.`,
      })
      return
    }

    const nextPayload: TransferRequest = {
      fromAccount: values.fromAccount.trim(),
      toAccount: values.toAccount.trim(),
      amount: numericAmount,
      idempotencyKey:
        intent &&
        intent.payload.fromAccount === values.fromAccount.trim() &&
        intent.payload.toAccount === values.toAccount.trim() &&
        intent.payload.amount === numericAmount
          ? intent.payload.idempotencyKey
          : createIdempotencyKey('tx'),
    }

    setIntent({
      payload: nextPayload,
      currency: selectedAccount.currency,
    })
    setStage('review')
  }

  async function executeTransferSubmission(activeIntent: PendingTransferIntent) {
    if (inFlightRef.current) return
    inFlightRef.current = true
    setSubmitError(null)
    setUnconfirmedReason(null)
    setStage('processing')

    try {
      const response = await createTransfer(activeIntent.payload)

      if (!response.transaction) {
        // Backend returned HTTP 200 "Transaction is still processing" without transaction document.
        setUnconfirmedReason(response.message)
        setStage('unconfirmed')
        return
      }

      const nextReceipt: SessionReceipt = {
        id: response.transaction._id || activeIntent.payload.idempotencyKey,
        transactionId: response.transaction._id,
        fromAccount: response.transaction.fromAccount || activeIntent.payload.fromAccount,
        toAccount: response.transaction.toAccount || activeIntent.payload.toAccount,
        amount: response.transaction.amount ?? activeIntent.payload.amount,
        currency: activeIntent.currency,
        idempotencyKey: activeIntent.payload.idempotencyKey,
        serverMessage: response.message,
        documentStatus: response.transaction.status,
        kind: 'transfer',
        recordedAt: response.transaction.updatedAt || response.transaction.createdAt || new Date().toISOString(),
      }

      recordSessionReceipt(nextReceipt)
      setReceipt(nextReceipt)
      setStage('receipt')

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['account-balance'] }),
        queryClient.invalidateQueries({ queryKey: ['transactions'] }),
      ])
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.kind === 'timeout' || error.kind === 'offline')
      ) {
        setUnconfirmedReason(error.message)
        setStage('unconfirmed')
        return
      }

      if (error instanceof ApiError && error.status === 500) {
        // Could be failed/reversed replay or transient server error; preserve same key option
        setUnconfirmedReason(error.message)
        setStage('unconfirmed')
        return
      }

      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Transfer request was rejected by the backend.',
      )
      setStage('review')
    } finally {
      inFlightRef.current = false
    }
  }

  function handleStartFresh() {
    setIntent(null)
    setReceipt(null)
    setSubmitError(null)
    setUnconfirmedReason(null)
    reset({
      fromAccount: activeAccounts[0]?._id ?? '',
      toAccount: '',
      amountInput: '',
    })
    setStage('enter')
  }

  return (
    <div className={`${styles.page} page-enter`}>
      <div className={styles.centered}>
        <div className={styles.header}>
          <h1 className="type-page-heading">Transfer funds</h1>
          <p className={styles.subtitle}>
            Move funds atomically between active accounts in the same currency.
          </p>
        </div>

        <ol className={styles.stepper} aria-label="Transfer steps">
          <li className={stage === 'enter' ? styles.stepActive : styles.stepDone}>
            1. Details
          </li>
          <li
            className={
              stage === 'review'
                ? styles.stepActive
                : stage === 'processing' || stage === 'receipt' || stage === 'unconfirmed'
                  ? styles.stepDone
                  : ''
            }
          >
            2. Review
          </li>
          <li
            className={
              stage === 'processing' || stage === 'receipt' || stage === 'unconfirmed'
                ? styles.stepActive
                : ''
            }
          >
            3. Result
          </li>
        </ol>

        {accountsQuery.isPending ? (
          <div className={styles.card}>
            <Skeleton width="100%" height={240} />
          </div>
        ) : accountsQuery.isError ? (
          <Banner tone="error" title="Could not load your accounts">
            {accountsQuery.error instanceof Error
              ? accountsQuery.error.message
              : 'Account retrieval failed.'}
          </Banner>
        ) : accounts.length === 0 ? (
          <EmptyState
            title="No source accounts available"
            description="Create an active ledger account before initiating a fund transfer."
            action={
              <Link href="/accounts">
                <Button variant="primary">Go to accounts</Button>
              </Link>
            }
          />
        ) : (
          <>
            {stage === 'enter' && (
              <form
                onSubmit={handleSubmit(handleContinueToReview)}
                noValidate
                className={styles.card}
              >
                <div className={styles.formStack}>
                  <Select
                    label="Source account"
                    error={errors.fromAccount?.message}
                    {...register('fromAccount')}
                  >
                    <option value="">Select an account</option>
                    {accounts.map((acc) => (
                      <option
                        key={acc._id}
                        value={acc._id}
                        disabled={acc.status !== 'ACTIVE'}
                      >
                        {formatShortId(acc._id)} · {acc.currency} · {acc.status}
                        {acc.status !== 'ACTIVE' ? ' (Disabled)' : ''}
                      </option>
                    ))}
                  </Select>

                  {selectedAccount && (
                    <div className={styles.balanceStrip}>
                      <div>
                        <span className="type-caption">Available balance</span>
                        <p className={`${styles.availableValue} tabular-nums`}>
                          {!selectedBalanceEntry || selectedBalanceEntry.status === 'loading' ? (
                            'Loading…'
                          ) : selectedBalanceEntry.status === 'error' ||
                            !selectedBalanceEntry.data ? (
                            <span className={styles.errorInline}>Unavailable</span>
                          ) : (
                            formatCurrency(
                              selectedBalanceEntry.data.balance,
                              selectedAccount.currency,
                            )
                          )}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void refreshSingleBalance(selectedAccount._id)}
                      >
                        <RefreshCw size={13} aria-hidden />
                        Refresh balance
                      </Button>
                    </div>
                  )}

                  <Input
                    label="Recipient account ID"
                    type="text"
                    placeholder="Paste 24-character account ObjectId"
                    autoComplete="off"
                    spellCheck={false}
                    className="mono"
                    hint="Recipient account ownership, status, and matching currency are verified on the server upon submission."
                    error={errors.toAccount?.message}
                    {...register('toAccount')}
                  />

                  <Input
                    label={`Amount (${selectedAccount?.currency || 'INR'})`}
                    type="text"
                    inputMode="decimal"
                    placeholder="0.00"
                    className="tabular-nums"
                    error={errors.amountInput?.message}
                    {...register('amountInput')}
                  />

                  {activeAccounts.length === 0 && (
                    <Banner tone="warning" title="No active source accounts">
                      All retrieved accounts are frozen or closed. Transfers require an
                      ACTIVE source account.
                    </Banner>
                  )}

                  <div className={styles.cardFooter}>
                    <Button
                      type="submit"
                      variant="primary"
                      disabled={activeAccounts.length === 0}
                    >
                      Continue to review
                    </Button>
                  </div>
                </div>
              </form>
            )}

            {stage === 'review' && intent && (
              <div className={styles.card}>
                <div className={styles.formStack}>
                  <div>
                    <h2 className="type-subheading">Review transfer</h2>
                    <p className="type-compact" style={{ color: 'var(--color-muted)' }}>
                      Confirm the accounts and amount before submitting to the ledger.
                    </p>
                  </div>

                  {submitError && (
                    <Banner tone="error" title="Transfer could not be completed">
                      {submitError}
                    </Banner>
                  )}

                  <dl className={styles.reviewList}>
                    <div className={styles.reviewRow}>
                      <dt>Source account</dt>
                      <dd className="mono">{intent.payload.fromAccount}</dd>
                    </div>
                    <div className={styles.reviewRow}>
                      <dt>Recipient account</dt>
                      <dd className="mono">{intent.payload.toAccount}</dd>
                    </div>
                    <div className={styles.reviewRow}>
                      <dt>Transfer amount</dt>
                      <dd className="tabular-nums">
                        {formatCurrency(intent.payload.amount, intent.currency)}
                      </dd>
                    </div>
                    <div className={styles.reviewRow}>
                      <dt>Currency</dt>
                      <dd>{intent.currency}</dd>
                    </div>
                    <div className={styles.reviewRow}>
                      <dt>Idempotency key</dt>
                      <dd className="mono">{intent.payload.idempotencyKey}</dd>
                    </div>
                  </dl>

                  <p className="type-caption">
                    No fees or exchange conversions are applied. Submitting executes a
                    double-entry transfer with this idempotency key.
                  </p>

                  <div className={styles.reviewActions}>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setSubmitError(null)
                        setStage('enter')
                      }}
                    >
                      <ArrowLeft size={14} aria-hidden />
                      Edit details
                    </Button>
                    <Button
                      variant="primary"
                      onClick={() => void executeTransferSubmission(intent)}
                    >
                      Confirm and send transfer
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {stage === 'processing' && intent && (
              <div className={styles.card} role="status" aria-live="polite">
                <div className={styles.processingBox}>
                  <div className={styles.processingSpinner} aria-hidden="true" />
                  <h2 className="type-subheading">Your transfer is being processed.</h2>
                  <p className="type-compact" style={{ color: 'var(--color-muted)' }}>
                    Sending {formatCurrency(intent.payload.amount, intent.currency)} to{' '}
                    <span className="mono">{formatShortId(intent.payload.toAccount)}</span>.
                    Do not refresh or close this window.
                  </p>
                  <p className="type-caption mono">
                    Idempotency key: {intent.payload.idempotencyKey}
                  </p>
                </div>
              </div>
            )}

            {stage === 'unconfirmed' && intent && (
              <div className={styles.card}>
                <div className={styles.formStack}>
                  <Banner tone="warning" title="Transfer outcome unconfirmed">
                    {unconfirmedReason ||
                      'The server did not return a confirmed completion receipt.'}
                  </Banner>

                  <p className="type-compact" style={{ color: 'var(--color-muted)' }}>
                    Because a network timeout, processing state, or server error does not
                    prove the transfer failed, retrying below reuses the{' '}
                    <strong>exact same idempotency key</strong> and payload so the backend
                    will not debit your account twice.
                  </p>

                  <dl className={styles.reviewList}>
                    <div className={styles.reviewRow}>
                      <dt>Idempotency key</dt>
                      <dd className="mono">{intent.payload.idempotencyKey}</dd>
                    </div>
                    <div className={styles.reviewRow}>
                      <dt>Amount</dt>
                      <dd className="tabular-nums">
                        {formatCurrency(intent.payload.amount, intent.currency)}
                      </dd>
                    </div>
                  </dl>

                  <div className={styles.reviewActions}>
                    <Button variant="secondary" onClick={handleStartFresh}>
                      Start new transfer
                    </Button>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <Link href="/transactions">
                        <Button variant="secondary">Check transactions</Button>
                      </Link>
                      <Button
                        variant="primary"
                        onClick={() => void executeTransferSubmission(intent)}
                      >
                        Retry with same key
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {stage === 'receipt' && receipt && (
              <TransactionReceipt
                receipt={receipt}
                onNewTransfer={handleStartFresh}
              />
            )}
          </>
        )}
      </div>
    </div>
  )
}
