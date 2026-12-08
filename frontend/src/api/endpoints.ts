import { APP_CONFIG } from '../app/config'
import type {
  AccountBalanceResponse,
  AccountsListResponse,
  AccountStatus,
  AuthResponse,
  CreateAccountResponse,
  HealthResponse,
  InitialFundsRequest,
  LedgerEntryType,
  LogoutResponse,
  TransactionDetailResponse,
  TransactionMutationResponse,
  TransactionsListResponse,
  TransactionStatus,
  TransferRequest,
} from '../types/api'
import { apiRequest } from './client'

export function checkBackendHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return apiRequest<HealthResponse>('/healthz', {
    method: 'GET',
    timeoutMs: 5_000,
    signal,
    suppressUnauthorizedEvent: true,
  })
}

export function registerUser(payload: {
  name: string
  email: string
  password: string
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: payload,
    suppressUnauthorizedEvent: true,
  })
}

export function loginUser(payload: {
  email: string
  password: string
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: payload,
    suppressUnauthorizedEvent: true,
  })
}

export function logoutUser(): Promise<LogoutResponse> {
  return apiRequest<LogoutResponse>('/api/auth/logout', {
    method: 'POST',
    suppressUnauthorizedEvent: true,
  })
}

export interface GetAccountsParams {
  page?: number
  limit?: number
  status?: AccountStatus
}

export function getAccounts(
  params: GetAccountsParams = {},
  options: { signal?: AbortSignal; suppressUnauthorizedEvent?: boolean } = {},
): Promise<AccountsListResponse> {
  const search = new URLSearchParams()
  if (params.page) search.set('page', String(params.page))
  if (params.limit) search.set('limit', String(params.limit))
  if (params.status) search.set('status', params.status)

  const query = search.toString()
  return apiRequest<AccountsListResponse>(`/api/accounts/${query ? `?${query}` : ''}`, {
    method: 'GET',
    signal: options.signal,
    suppressUnauthorizedEvent: options.suppressUnauthorizedEvent,
  })
}

export function createAccount(payload?: { currency?: string }): Promise<CreateAccountResponse> {
  return apiRequest<CreateAccountResponse>('/api/accounts/', {
    method: 'POST',
    body: payload ?? {},
  })
}

export function getAccountBalance(
  accountId: string,
  signal?: AbortSignal,
): Promise<AccountBalanceResponse> {
  return apiRequest<AccountBalanceResponse>(
    `/api/accounts/balance/${encodeURIComponent(accountId)}`,
    {
      method: 'GET',
      signal,
    },
  )
}

export interface GetTransactionsParams {
  page?: number
  limit?: number
  accountId?: string
  status?: TransactionStatus
  type?: LedgerEntryType
}

export function getTransactions(
  params: GetTransactionsParams = {},
  signal?: AbortSignal,
): Promise<TransactionsListResponse> {
  const search = new URLSearchParams()
  if (params.page) search.set('page', String(params.page))
  if (params.limit) search.set('limit', String(params.limit))
  if (params.accountId) search.set('accountId', params.accountId)
  if (params.status) search.set('status', params.status)
  if (params.type && params.accountId) search.set('type', params.type)

  const query = search.toString()
  return apiRequest<TransactionsListResponse>(
    `/api/transactions/${query ? `?${query}` : ''}`,
    {
      method: 'GET',
      signal,
    },
  )
}

export function getTransactionById(
  transactionId: string,
  signal?: AbortSignal,
): Promise<TransactionDetailResponse> {
  return apiRequest<TransactionDetailResponse>(
    `/api/transactions/${encodeURIComponent(transactionId)}`,
    {
      method: 'GET',
      signal,
    },
  )
}

export function createTransfer(
  payload: TransferRequest,
): Promise<TransactionMutationResponse> {
  return apiRequest<TransactionMutationResponse>('/api/transactions/', {
    method: 'POST',
    body: payload,
    timeoutMs: APP_CONFIG.transferTimeoutMs,
  })
}

export function createInitialFundsTransfer(
  payload: InitialFundsRequest,
): Promise<TransactionMutationResponse> {
  return apiRequest<TransactionMutationResponse>(
    '/api/transactions/system/initial-funds',
    {
      method: 'POST',
      body: payload,
      timeoutMs: APP_CONFIG.transferTimeoutMs,
    },
  )
}
