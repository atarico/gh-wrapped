export const SECONDS = (count: number): number => count * 1000

export const EXCHANGE_TIMEOUT = SECONDS(10)
export const REVOKE_TIMEOUT = SECONDS(5)
export const AVATAR_TIMEOUT = SECONDS(5)
export const STARS_TIMEOUT = SECONDS(5)
export const SHELL_TIMEOUT = SECONDS(5)
export const ASSET_TIMEOUT = SECONDS(10)

export const within = (milliseconds: number): AbortSignal => AbortSignal.timeout(milliseconds)
