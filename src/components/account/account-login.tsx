import { VisibilityOffRounded, VisibilityRounded } from '@mui/icons-material'
import {
  Box,
  Button,
  CircularProgress,
  IconButton,
  InputAdornment,
  Link,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useLockFn } from 'ahooks'
import dayjs from 'dayjs'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { openProviderLink } from '@/hooks/use-provider-links'
import {
  accountLogin,
  accountTelegramPoll,
  accountTelegramStart,
} from '@/services/cmds'
import { showNotice } from '@/services/notice-service'
import type { TranslationKey } from '@/types/generated/i18n-keys'
import {
  type AccountProblem,
  type AccountSignIn,
  type AccountSubscription,
  accountStep,
  pollSignIn,
} from '@/utils/account-login'

const CABINET_URL = 'https://web.libregate.xyz'
const BOT_URL = 'https://t.me/LibreGate_App'
const POLL_INTERVAL_MS = 3000

const PROBLEM_TEXTS = {
  credentials: 'shared.account.problems.credentials',
  emailFormat: 'shared.account.problems.emailFormat',
  unverified: 'shared.account.problems.unverified',
  refused: 'shared.account.problems.refused',
  tooManyAttempts: 'shared.account.problems.tooManyAttempts',
  server: 'shared.account.problems.server',
  unreachable: 'shared.account.problems.unreachable',
  expired: 'shared.account.problems.expired',
  empty: 'shared.account.problems.empty',
  withheld: 'shared.account.problems.withheld',
} as const satisfies Record<AccountProblem, TranslationKey>

interface Props {
  /** A subscription is being added: nothing here can be pressed. */
  adding: boolean
  onSubscription: (url: string) => Promise<void>
}

/**
 * One-time sign-in: the account is only asked for the subscription link, after
 * that the subscription lives on its own, like one added by link.
 */
export const AccountLogin = ({ adding, onSubscription }: Props) => {
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordShown, setPasswordShown] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<AccountProblem>()
  const [telegram, setTelegram] = useState<{ webUrl: string; appUrl: string }>()
  const [found, setFound] = useState<AccountSubscription[]>()
  // Every attempt has a number: an answer to a cancelled one, or one that came
  // after the window was closed, must not add anything.
  const attemptRef = useRef(0)

  useEffect(
    () => () => {
      attemptRef.current += 1
    },
    [],
  )

  const begin = () => {
    attemptRef.current += 1
    setProblem(undefined)
    setBusy(true)
    return attemptRef.current
  }

  const reset = () => {
    attemptRef.current += 1
    setBusy(false)
    setTelegram(undefined)
    setFound(undefined)
    setProblem(undefined)
  }

  const settle = async (answer: AccountSignIn) => {
    setTelegram(undefined)
    setBusy(false)
    const step = accountStep(answer)
    if (step.kind === 'problem') setProblem(step.problem)
    if (step.kind !== 'choose') return
    setPassword('')
    // The list stays on screen while adding: if that fails, it can be repeated
    // without signing in again.
    setFound(step.subscriptions)
    if (step.addNow) await onSubscription(step.subscriptions[0].url)
  }

  const fail = (attempt: number, error: unknown) => {
    if (attempt !== attemptRef.current) return
    reset()
    showNotice.error(error)
  }

  const canLogin = Boolean(email.trim() && password) && !busy && !adding

  const login = useLockFn(async () => {
    if (!canLogin) return
    const attempt = begin()
    try {
      const answer = await accountLogin(email.trim(), password)
      if (attempt === attemptRef.current) await settle(answer)
    } catch (error) {
      fail(attempt, error)
    }
  })

  // Not under a lock: a cancelled wait may still be asking when the next begins.
  const loginWithTelegram = async () => {
    const attempt = begin()
    const stopped = () => attempt !== attemptRef.current
    try {
      const start = await accountTelegramStart()
      if (stopped()) return
      if (start.state === 'failed') {
        await settle(start)
        return
      }
      const deadline = Date.now() + start.expiresIn * 1000
      setTelegram({ webUrl: start.webUrl, appUrl: start.appUrl })
      void openProviderLink(start.webUrl)
      const answer = await pollSignIn({
        poll: () => accountTelegramPoll(start.token, start.pollSecret),
        pause: () =>
          new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS)),
        stopped,
        now: Date.now,
        deadline,
      })
      if (answer) await settle(answer)
    } catch (error) {
      fail(attempt, error)
    }
  }

  if (found) {
    return (
      <Stack sx={{ gap: 0.5, width: '100%' }}>
        <Typography variant="body2" color="text.secondary">
          {t('shared.account.choose')}
        </Typography>
        <List dense disablePadding>
          {found.map((subscription) => {
            const ends = dayjs(subscription.endDate)
            const details = [
              !subscription.active && t('shared.account.inactive'),
              subscription.endDate &&
                ends.isValid() &&
                t('shared.account.until', { date: ends.format('DD.MM.YYYY') }),
            ].filter(Boolean)
            return (
              <ListItemButton
                key={subscription.id}
                disabled={adding}
                sx={{ borderRadius: 1 }}
                onClick={() => void onSubscription(subscription.url)}
              >
                <ListItemText
                  primary={
                    subscription.name ??
                    t('shared.account.unnamed', { id: subscription.id })
                  }
                  secondary={details.join(' · ') || undefined}
                />
              </ListItemButton>
            )
          })}
        </List>
        <Button size="small" disabled={adding} onClick={reset}>
          {t('shared.account.back')}
        </Button>
      </Stack>
    )
  }

  if (telegram) {
    return (
      <Stack sx={{ gap: 1, width: '100%', alignItems: 'center' }}>
        <CircularProgress size={24} />
        <Typography variant="body2" sx={{ textAlign: 'center' }}>
          {t('shared.account.telegramWaiting')}
        </Typography>
        <Stack
          direction="row"
          sx={{ gap: 1, flexWrap: 'wrap', justifyContent: 'center' }}
        >
          <Button
            size="small"
            onClick={() => void openProviderLink(telegram.appUrl)}
          >
            {t('shared.account.openTelegramApp')}
          </Button>
          <Button
            size="small"
            onClick={() => void openProviderLink(telegram.webUrl)}
          >
            {t('shared.account.openTelegramWeb')}
          </Button>
        </Stack>
        <Button size="small" color="inherit" onClick={reset}>
          {t('shared.actions.cancel')}
        </Button>
      </Stack>
    )
  }

  const passwordToggle = t(
    passwordShown
      ? 'shared.account.hidePassword'
      : 'shared.account.showPassword',
  )

  return (
    <Stack
      component="form"
      noValidate
      sx={{ gap: 1, width: '100%' }}
      onSubmit={(event) => {
        event.preventDefault()
        void login()
      }}
    >
      <TextField
        fullWidth
        size="small"
        type="email"
        autoComplete="username"
        label={t('shared.account.email')}
        value={email}
        disabled={busy || adding}
        onChange={(event) => setEmail(event.target.value)}
      />
      <TextField
        fullWidth
        size="small"
        type={passwordShown ? 'text' : 'password'}
        autoComplete="current-password"
        label={t('shared.account.password')}
        value={password}
        disabled={busy || adding}
        onChange={(event) => setPassword(event.target.value)}
        slotProps={{
          input: {
            endAdornment: (
              <InputAdornment position="end">
                <IconButton
                  size="small"
                  edge="end"
                  title={passwordToggle}
                  aria-label={passwordToggle}
                  onClick={() => setPasswordShown((shown) => !shown)}
                >
                  {passwordShown ? (
                    <VisibilityOffRounded fontSize="small" />
                  ) : (
                    <VisibilityRounded fontSize="small" />
                  )}
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
      />
      {problem && (
        <Typography variant="caption" role="alert" sx={{ color: 'error.main' }}>
          {t(PROBLEM_TEXTS[problem])}
        </Typography>
      )}
      <Button
        type="submit"
        variant="contained"
        loading={busy}
        disabled={!canLogin}
      >
        {t('shared.account.login')}
      </Button>
      <Button
        variant="outlined"
        disabled={busy || adding}
        onClick={() => void loginWithTelegram()}
      >
        {t('shared.account.loginTelegram')}
      </Button>
      <Box sx={{ textAlign: 'center' }}>
        <Typography variant="caption" color="text.secondary">
          {t('shared.account.noAccount')}{' '}
          <Link
            component="button"
            type="button"
            variant="caption"
            onClick={() => void openProviderLink(CABINET_URL)}
          >
            {t('shared.account.registerWeb')}
          </Link>
          {' · '}
          <Link
            component="button"
            type="button"
            variant="caption"
            onClick={() => void openProviderLink(BOT_URL)}
          >
            {t('shared.account.registerBot')}
          </Link>
        </Typography>
        <br />
        <Link
          component="button"
          type="button"
          variant="caption"
          color="text.secondary"
          onClick={() => void openProviderLink(CABINET_URL)}
        >
          {t('shared.account.forgotPassword')}
        </Link>
      </Box>
    </Stack>
  )
}
