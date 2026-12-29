interface Limiter {
  limit(options: { key: string }): Promise<{ success: boolean }>
}

/**
 * What one visitor is counted by. A home gets a whole /64 network of IPv6 addresses, so changing
 * the address inside it must not start a new count.
 */
function visitorOf(ip: string): string {
  if (!ip.includes(':')) return ip || 'unknown'
  // An IPv4 address can be written at the end
  const hex = ip.toLowerCase().replace(/(\d+)\.(\d+)\.(\d+)\.(\d+)$/, (_, ...parts) => {
    const [a, b, c, d] = parts.slice(0, 4).map(Number)
    return `${(a * 256 + b).toString(16)}:${(c * 256 + d).toString(16)}`
  })
  const [head, tail] = hex.split('::').map((side) => side.split(':').filter(Boolean))
  const missing = tail ? Array(Math.max(0, 8 - head.length - tail.length)).fill('0') : []
  const groups = [...head, ...missing, ...(tail ?? [])].map((group) => parseInt(group, 16) || 0)
  if (groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff) {
    return groups.slice(6, 8).flatMap((g) => [g >> 8, g & 255]).join('.')
  }
  return `${groups.slice(0, 4).map((g) => g.toString(16)).join(':')}::/64`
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
    const { success } = await limiter.limit({ key: visitorOf(ip?.trim() ?? '') })
    return success ? 'ok' : 'limited'
  } catch {
    return 'unavailable'
  }
}
