type AccountFault =
  | 'credentials'
  | 'emailFormat'
  | 'unverified'
  | 'refused'
  | 'tooManyAttempts'
  | 'server'
  | 'unreachable'

export interface AccountSubscription {
  id: number
  name: string | null
  endDate: string | null
  active: boolean
  url: string
}

/** Mirrors `SignIn` in `feat/account.rs`. */
export type AccountSignIn =
  | {
      state: 'signedIn'
      subscriptions: AccountSubscription[]
      withheld: boolean
    }
  | { state: 'waiting' }
  | { state: 'expired' }
  | { state: 'failed'; fault: AccountFault }

/** Mirrors `TelegramStart` in `feat/account.rs`. */
export type AccountTelegramStart =
  | {
      state: 'started'
      token: string
      pollSecret: string
      webUrl: string
      appUrl: string
      expiresIn: number
    }
  | { state: 'failed'; fault: AccountFault }

export type AccountProblem = AccountFault | 'expired' | 'empty' | 'withheld'

export type AccountStep =
  | { kind: 'wait' }
  | { kind: 'problem'; problem: AccountProblem }
  | { kind: 'choose'; subscriptions: AccountSubscription[]; addNow: boolean }

/** What the window does with an answer: the only subscription needs no choice. */
export const accountStep = (answer: AccountSignIn): AccountStep => {
  switch (answer.state) {
    case 'waiting':
      return { kind: 'wait' }
    case 'expired':
      return { kind: 'problem', problem: 'expired' }
    case 'failed':
      return { kind: 'problem', problem: answer.fault }
    case 'signedIn': {
      const { subscriptions, withheld } = answer
      if (subscriptions.length === 0) {
        return { kind: 'problem', problem: withheld ? 'withheld' : 'empty' }
      }
      return {
        kind: 'choose',
        subscriptions,
        addNow: subscriptions.length === 1 && !withheld,
      }
    }
  }
}

interface PollOptions {
  poll: () => Promise<AccountSignIn>
  pause: () => Promise<void>
  /** Cancelled or the window is gone: the answer is of no use any more. */
  stopped: () => boolean
  now: () => number
  deadline: number
}

/** Ask until there is a verdict; `undefined` — stopped from outside. */
export const pollSignIn = async ({
  poll,
  pause,
  stopped,
  now,
  deadline,
}: PollOptions): Promise<AccountSignIn | undefined> => {
  while (now() < deadline) {
    await pause()
    if (stopped()) return undefined
    // The link may have expired during the pause: nothing left to ask about.
    if (now() >= deadline) break
    const answer = await poll()
    if (stopped()) return undefined
    if (answer.state !== 'waiting') return answer
  }
  return { state: 'expired' }
}
