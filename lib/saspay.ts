type SasPayResponse = {
  id?: string
  checkout_url?: string
  status?: string
  transaction_status?: string | null
  message?: string
  data?: SasPayResponse
}

export function getSasPayConfig() {
  const apiKey = process.env.SASPAY_API_KEY?.trim()
  if (!apiKey) throw new Error('Ajoute SASPAY_API_KEY dans .env.local pour activer les recharges.')
  const environment = process.env.SASPAY_ENV === 'production' ? 'production' : 'sandbox'
  const baseUrl = environment === 'production'
    ? 'https://api.saspay.me/api/v1'
    : 'https://sandbox-api.saspay.me/api/v1'
  const country = (process.env.SASPAY_COUNTRY || 'CI').toUpperCase()
  return { apiKey, baseUrl, country }
}

export async function saspayRequest(path: string, init: RequestInit = {}) {
  const config = getSasPayConfig()
  const response = await fetch(`${config.baseUrl}${path}`, {
    ...init,
    cache: 'no-store',
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
      ...init.headers,
    },
  })
  const body = await response.json().catch(() => ({})) as SasPayResponse
  return { response, data: body.data ?? body }
}
