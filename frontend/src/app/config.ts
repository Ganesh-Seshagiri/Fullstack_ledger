const rawTimeout = process.env.NEXT_PUBLIC_TRANSFER_TIMEOUT_MS
const parsedTimeout = Number(rawTimeout)

export const APP_CONFIG = {
  transferTimeoutMs:
    Number.isFinite(parsedTimeout) && parsedTimeout >= 5_000 ? parsedTimeout : 35_000,
  defaultTimeoutMs: 12_000,
  enableSystemFunding: process.env.NEXT_PUBLIC_ENABLE_SYSTEM_FUNDING === 'true',
} as const
