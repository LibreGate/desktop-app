import { ExpandLessRounded, ExpandMoreRounded } from '@mui/icons-material'
import {
  Box,
  Button,
  Collapse,
  Divider,
  LinearProgress,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useLockFn } from 'ahooks'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import libregateLogo from '@/assets/image/libregate-logo.png'
import { AccountLogin } from '@/components/account/account-login'
import { BalanceCard } from '@/components/home/balance-card'
import { CONNECT_RING, ConnectButton } from '@/components/home/connect-button'
import { CoreStatus } from '@/components/home/core-status'
import { FirewallStatus } from '@/components/home/firewall-status'
import { Garland } from '@/components/home/new-year/decor'
import { ProviderBanners } from '@/components/home/provider-banners'
import { ProviderHeader } from '@/components/home/provider-header'
import { ProviderLinksCard } from '@/components/home/provider-links'
import { ServerSelect, ServerSelectRow } from '@/components/home/server-select'
import { SubscriptionCard } from '@/components/home/subscription-card'
import { TunStatus } from '@/components/home/tun-status'
import { PasteLinkAdornment } from '@/components/profile/paste-link-button'
import { addStageText, useAddStage } from '@/hooks/use-add-stage'
import { useConnectButton } from '@/hooks/use-connect-button'
import { useProfiles } from '@/hooks/use-profiles'
import { openProviderLink } from '@/hooks/use-provider-links'
import { useSimpleMode } from '@/hooks/use-simple-mode'
import { useFitWindowToContent } from '@/hooks/use-window-fit'
import { importProfile } from '@/services/cmds'
import { showNotice } from '@/services/notice-service'

const HomeSimplePage = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const {
    current,
    profiles,
    error: profilesError,
    mutateProfiles,
  } = useProfiles()
  const { connected, state, errorText, toggle } = useConnectButton()
  const { simpleMode, setSimpleMode } = useSimpleMode()
  const { fitRef, compact } = useFitWindowToContent()

  const [serverOpen, setServerOpen] = useState(false)
  const [subUrl, setSubUrl] = useState('')
  const [linkOpen, setLinkOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const { stage: addStage, reset: resetAddStage } = useAddStage()

  const addSubscription = useLockFn(async (address: string) => {
    const url = address.trim()
    if (!url) return
    resetAddStage()
    setAdding(true)
    try {
      const added = await importProfile(url)
      await mutateProfiles()
      setSubUrl('')
      if (!added) {
        showNotice.info(
          'shared.feedback.notifications.importSubscriptionExists',
        )
      }
    } catch (error) {
      showNotice.error(error)
    } finally {
      setAdding(false)
    }
  })

  if (!profiles && !profilesError) {
    return <Stack sx={{ height: '100%' }} />
  }

  if (!current) {
    return (
      <Stack
        ref={fitRef}
        sx={{
          position: 'relative',
          height: '100%',
          alignItems: 'center',
          gap: 2,
          px: 4,
          overflowY: 'auto',
          // Centred by margins: `justifyContent` would cut off the top of
          // content taller than the window, out of reach of scrolling.
          '& > *': { flexShrink: 0 },
        }}
      >
        <Box
          component="img"
          src={libregateLogo}
          alt=""
          sx={{ width: 80, height: 80, borderRadius: '50%', mt: 'auto' }}
        />
        <Garland />
        <Typography variant="h5">{t('home.pages.simple.welcome')}</Typography>
        <Typography color="text.secondary" sx={{ textAlign: 'center' }}>
          {t('home.pages.simple.welcomeHint')}
        </Typography>
        <Stack sx={{ gap: 0.5, width: '100%', maxWidth: 480 }}>
          <AccountLogin adding={adding} onSubscription={addSubscription} />
          <Divider sx={{ my: 1 }}>
            <Typography variant="caption" color="text.secondary">
              {t('shared.account.or')}
            </Typography>
          </Divider>
          <Button
            size="small"
            aria-expanded={linkOpen}
            endIcon={linkOpen ? <ExpandLessRounded /> : <ExpandMoreRounded />}
            onClick={() => setLinkOpen((shown) => !shown)}
          >
            {t('shared.account.useLink')}
          </Button>
          <Collapse in={linkOpen} unmountOnExit>
            <Stack direction="row" sx={{ gap: 1, pt: 0.5 }}>
              <TextField
                fullWidth
                size="small"
                value={subUrl}
                onChange={(event) => setSubUrl(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void addSubscription(subUrl)
                }}
                placeholder={t('home.pages.simple.subscriptionPlaceholder')}
                slotProps={{
                  htmlInput: {
                    'aria-label': t(
                      'home.pages.simple.subscriptionPlaceholder',
                    ),
                  },
                  input: {
                    endAdornment: (
                      <PasteLinkAdornment
                        disabled={adding}
                        onPaste={setSubUrl}
                      />
                    ),
                  },
                }}
              />
              <Button
                variant="contained"
                disabled={!subUrl.trim() || adding}
                onClick={() => void addSubscription(subUrl)}
              >
                {t('shared.actions.add')}
              </Button>
            </Stack>
          </Collapse>
          {adding && (
            <Box sx={{ px: 0.5 }}>
              <LinearProgress />
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: 'block', mt: 0.5 }}
              >
                {t(
                  ...addStageText(
                    addStage ?? { stage: 'checking', attempt: 1 },
                  ),
                )}
              </Typography>
            </Box>
          )}
        </Stack>
        <Stack direction="row" sx={{ gap: 1, mb: 'auto' }}>
          <Button
            size="small"
            color="inherit"
            sx={{ color: 'text.secondary' }}
            onClick={() => void navigate('/settings')}
          >
            {t('layout.components.navigation.tabs.settings')}
          </Button>
          <Button
            size="small"
            color="inherit"
            sx={{ color: 'text.secondary' }}
            onClick={() => setSimpleMode(!simpleMode).catch(showNotice.error)}
          >
            {t(
              simpleMode
                ? 'home.pages.simple.toAdvanced'
                : 'home.pages.advanced.toSimple',
            )}
          </Button>
        </Stack>
      </Stack>
    )
  }

  return (
    <Stack
      ref={fitRef}
      sx={{ position: 'relative', height: '100%', overflowY: 'auto' }}
    >
      <Garland />
      <Stack
        sx={{
          p: compact ? 1.25 : 2,
          gap: compact ? 1 : 1.5,
          width: '100%',
          maxWidth: 520,
          mx: 'auto',
          flex: '1 0 auto',
        }}
      >
        <ProviderHeader profile={current} showSettings />

        <ProviderBanners profile={current} onChanged={mutateProfiles} />

        <Stack sx={{ alignItems: 'center', pt: `${CONNECT_RING}px` }}>
          <ConnectButton
            state={state}
            errorText={errorText}
            compact={compact}
            onToggle={() => void toggle()}
          />
        </Stack>

        {/* Без обёрток: пустой блок не должен добавлять шаг. */}
        <CoreStatus />
        <TunStatus />
        <FirewallStatus />

        <ServerSelectRow
          onOpen={() => setServerOpen(true)}
          connected={connected}
        />
        <ServerSelect open={serverOpen} onClose={() => setServerOpen(false)} />

        <SubscriptionCard profile={current} />

        <BalanceCard profile={current} />

        {current.portal_url && (
          <Button
            variant="contained"
            onClick={() => void openProviderLink(current.portal_url)}
          >
            {t('home.pages.simple.renewSubscription')}
          </Button>
        )}

        <ProviderLinksCard profile={current} compact={compact} />

        <Box sx={{ mt: 'auto', textAlign: 'center' }}>
          <Button
            size="small"
            color="inherit"
            sx={{ color: 'text.secondary' }}
            onClick={() => setSimpleMode(false).catch(showNotice.error)}
          >
            {t('home.pages.simple.toAdvanced')}
          </Button>
        </Box>
      </Stack>
    </Stack>
  )
}

export default HomeSimplePage
