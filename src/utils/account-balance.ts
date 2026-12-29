const SERVICE_DOMAIN = 'libregate.xyz'

/** Mirrors `short_uuid` in `feat/account.rs`: other providers have no balance. */
export const isLibreGateSubscription = (link?: string) => {
  if (!link || !URL.canParse(link)) return false
  const { protocol, hostname } = new URL(link)
  return (
    protocol === 'https:' &&
    (hostname === SERVICE_DOMAIN || hostname.endsWith(`.${SERVICE_DOMAIN}`))
  )
}

/** The account is kept in roubles whatever the interface language. */
export const balanceText = (
  kopeks: number | null | undefined,
  locale: string,
) =>
  typeof kopeks === 'number'
    ? new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: 'RUB',
        currencyDisplay: 'narrowSymbol',
      }).format(kopeks / 100)
    : '—'
