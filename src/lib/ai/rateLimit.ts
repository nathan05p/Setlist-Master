interface Limiter {
  limit(options: { key: string }): Promise<{ success: boolean }>
}

/** In production a missing limiter closes the assistant: every answer costs money. */
export async function checkAiLimit(
  limiter: Limiter | undefined,
  ip: string | null,
  isProduction: boolean
): Promise<'ok' | 'limited' | 'unavailable'> {
  if (!limiter) return isProduction ? 'unavailable' : 'ok'
  try {
    // Requests without an address share one allowance
    const { success } = await limiter.limit({ key: ip?.trim() || 'unknown' })
    return success ? 'ok' : 'limited'
  } catch {
    return 'unavailable'
  }
}
