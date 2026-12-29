import { Box, Button, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'

import { openProviderLink } from '@/hooks/use-provider-links'
import { CARD_SURFACE, CARD_TITLE, CARD_VALUE } from '@/pages/_theme'
import { accountBalance } from '@/services/cmds'
import { useQuery } from '@/services/query-client'
import { balanceText, isLibreGateSubscription } from '@/utils/account-balance'
import { localeTag } from '@/utils/language'

const TOP_UP_URL = 'https://web.libregate.xyz/balance/top-up'

interface Props {
  profile: IProfileItem
}

/** Balance of the LibreGate account the subscription belongs to. */
export const BalanceCard = ({ profile }: Props) => {
  const { t, i18n } = useTranslation()
  const { uid, url } = profile
  const ours = isLibreGateSubscription(url)

  const { data: kopeks } = useQuery({
    // The address too: a profile can be given another subscription.
    queryKey: ['accountBalance', uid, url],
    queryFn: () => accountBalance(uid),
    enabled: ours,
    staleTime: 60_000,
    retry: 0,
    refetchOnWindowFocus: true,
  })

  if (!ours) return null

  return (
    <Box
      sx={{
        ...CARD_SURFACE,
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        px: 1.75,
        py: 1.25,
      }}
    >
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography
          variant="caption"
          color="text.secondary"
          noWrap
          sx={{ ...CARD_TITLE, display: 'block' }}
        >
          {t('home.components.balance.title')}
        </Typography>
        <Typography noWrap sx={CARD_VALUE}>
          {balanceText(kopeks, localeTag(i18n.language))}
        </Typography>
      </Box>
      <Button
        variant="outlined"
        size="small"
        sx={{ flex: 'none' }}
        onClick={() => void openProviderLink(TOP_UP_URL)}
      >
        {t('home.components.balance.topUp')}
      </Button>
    </Box>
  )
}
