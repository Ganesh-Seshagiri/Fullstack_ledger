import { APP_CONFIG } from '../app/config'

export type ApiErrorKind =
  | 'offline'
  | 'timeout'
  | 'unauthorized'
  | 'forbidden'
  | 'validation'
  | 'not_found'
  | 'conflict'
  | 'server'
  | 'unexpected'

export class ApiError extends Error {
  readonly status: number | null
  readonly kind: ApiErrorKind
  readonly rawStatus?: string

  constructor({
    message,
    status,
    kind,
    rawStatus,
  }: {
    message: string
    status: number | null
    kind: ApiErrorKind
    rawStatus?: string
  }) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.kind = kind
    this.rawStatus = rawStatus
  }
}

type UnauthorizedHandler = () => void
const unauthorizedListeners = new Set<UnauthorizedHandler>()

export function subscribeUnauthorized(handler: UnauthorizedHandler): () => void {
  unauthorizedListeners.add(handler)
  return () => {
    unauthorizedListeners.delete(handler)
  }
}

function notifyUnauthorized(): void {
  unauthorizedListeners.forEach((handler) => handler())
}

function mapStatusToKind(status: number): ApiErrorKind {
  if (status === 401) return 'unauthorized'
  if (status === 403) return 'forbidden'
  if (status === 404) return 'not_found'
  if (status === 409) return 'conflict'
  if (status === 400 || status === 422) return 'validation'
  if (status >= 500) return 'server'
  return 'unexpected'
}

export interface RequestOptions {
  method?: 'GET' | 'POST'
  body?: unknown
  timeoutMs?: number
  signal?: AbortSignal
  suppressUnauthorizedEvent?: boolean
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const {
    method = 'GET',
    body,
    timeoutMs = APP_CONFIG.defaultTimeoutMs,
    signal,
    suppressUnauthorizedEvent = false,
  } = options

  const controller = new AbortController()
  let timedOut = false

  const timeoutId = window.setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  const forwardAbort = () => controller.abort()
  if (signal) {
    if (signal.aborted) {
      window.clearTimeout(timeoutId)
      controller.abort()
    } else {
      signal.addEventListener('abort', forwardAbort, { once: true })
    }
  }

  try {
    const response = await fetch(path, {
      method,
      credentials: 'include',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })

    const contentType = response.headers.get('content-type') || ''
    let payload: Record<string, unknown> | null = null

    if (contentType.includes('application/json')) {
      try {
        payload = (await response.json()) as Record<string, unknown>
      } catch {
        payload = null
      }
    }

    if (!response.ok) {
      const serverMessage =
        payload && typeof payload.message === 'string' && payload.message.trim()
          ? payload.message.trim()
          : `Request failed with status ${response.status}`

      const kind = mapStatusToKind(response.status)
      if (response.status === 401 && !suppressUnauthorizedEvent) {
        notifyUnauthorized()
      }

      throw new ApiError({
        message: serverMessage,
        status: response.status,
        kind,
        rawStatus:
          payload && typeof payload.status === 'string' ? payload.status : undefined,
      })
    }

    if (payload === null) {
      throw new ApiError({
        message: 'The server returned an unexpected non-JSON response.',
        status: response.status,
        kind: 'unexpected',
      })
    }

    return payload as unknown as T
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }

    if (timedOut) {
      throw new ApiError({
        message:
          'The request timed out before the server confirmed a response. The operation outcome is unconfirmed.',
        status: null,
        kind: 'timeout',
      })
    }

    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError({
        message: 'The request was cancelled before completion.',
        status: null,
        kind: 'offline',
      })
    }

    throw new ApiError({
      message:
        'Unable to reach the Ledger backend service. Verify your connection and that the API server is running.',
      status: null,
      kind: 'offline',
    })
  } finally {
    window.clearTimeout(timeoutId)
    if (signal) {
      signal.removeEventListener('abort', forwardAbort)
    }
  }
}
