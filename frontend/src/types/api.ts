export type AccountStatus = 'ACTIVE' | 'FROZEN' | 'CLOSED'

export type TransactionStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'REVERSED'

export type LedgerEntryType = 'DEBIT' | 'CREDIT'

export interface UserProfile {
  _id: string
  email: string
  name: string
}

export interface AuthResponse {
  user: UserProfile
  token: string
}

export interface LogoutResponse {
  message: string
}

export interface HealthResponse {
  status: string
  message: string
}

export interface PaginationMeta {
  total: number
  page: number
  limit: number
  totalPages: number
  hasNextPage: boolean
  hasPrevPage: boolean
}

export interface Account {
  _id: string
  user: string
  status: AccountStatus
  currency: string
  createdAt?: string
  updatedAt?: string
}

export interface AccountsListResponse {
  accounts: Account[]
  pagination: PaginationMeta
}

export interface CreateAccountResponse {
  account: Account
}

export interface AccountBalanceResponse {
  accountId: string
  currency: string
  balance: number
}

export interface TransactionRecord {
  _id: string
  fromAccount: string
  toAccount: string
  status: TransactionStatus
  amount: number
  idempotencyKey: string
  createdAt?: string
  updatedAt?: string
}

export interface PopulatedAccountRef {
  _id: string
  currency: string
  status: AccountStatus
  user?: string
}

export interface TransactionHistoryItem {
  _id: string
  fromAccount: PopulatedAccountRef | null
  toAccount: PopulatedAccountRef | null
  status: TransactionStatus
  amount: number
  idempotencyKey: string
  createdAt?: string
  updatedAt?: string
}

export interface TransactionsListResponse {
  transactions: TransactionHistoryItem[]
  pagination: PaginationMeta
}

export interface LedgerEntry {
  _id: string
  account: string
  amount: number
  transaction: string
  type: LedgerEntryType
  createdAt?: string
  updatedAt?: string
}

export interface TransactionDetailResponse {
  transaction: TransactionHistoryItem
  ledgerEntries: LedgerEntry[]
}

export interface TransferRequest {
  fromAccount: string
  toAccount: string
  amount: number
  idempotencyKey: string
}

export interface InitialFundsRequest {
  toAccount: string
  amount: number
  idempotencyKey: string
}

export interface TransactionMutationResponse {
  message: string
  transaction?: TransactionRecord
}

export interface SessionReceipt {
  id: string
  transactionId?: string
  fromAccount?: string
  toAccount: string
  amount: number
  currency: string
  idempotencyKey: string
  serverMessage: string
  documentStatus?: TransactionStatus
  kind: 'transfer' | 'initial-funds'
  recordedAt: string
}
