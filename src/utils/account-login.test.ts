import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { type AccountSignIn, accountStep, pollSignIn } from './account-login.ts'

const subscription = (id: number) => ({
  id,
  name: null,
  endDate: null,
  active: true,
  url: `https://example.com/${id}`,
})

const signedIn = (count: number, withheld = false): AccountSignIn => ({
  state: 'signedIn',
  subscriptions: Array.from({ length: count }, (_, id) => subscription(id)),
  withheld,
})

describe('what follows an account answer', () => {
  it('adds the only subscription at once and lets choose among several', () => {
    const one = accountStep(signedIn(1))
    const two = accountStep(signedIn(2))
    assert.equal(one.kind === 'choose' && one.addNow, true)
    assert.equal(two.kind === 'choose' && two.addNow, false)
  })

  it('does not pick silently when another subscription has no link', () => {
    const step = accountStep(signedIn(1, true))
    assert.equal(step.kind === 'choose' && step.addNow, false)
  })

  it('tells no subscriptions from subscriptions without a link', () => {
    assert.deepEqual(accountStep(signedIn(0)), {
      kind: 'problem',
      problem: 'empty',
    })
    assert.deepEqual(accountStep(signedIn(0, true)), {
      kind: 'problem',
      problem: 'withheld',
    })
  })
})

describe('waiting for Telegram', () => {
  const run = (
    answers: AccountSignIn[],
    stopAfter = Infinity,
    deadline = 99,
  ) => {
    let asked = 0
    let clock = 0
    return pollSignIn({
      poll: async () => answers[asked++] ?? { state: 'waiting' },
      pause: async () => {
        clock += 1
      },
      stopped: () => asked >= stopAfter,
      now: () => clock,
      deadline,
    })
  }

  it('asks until there is a verdict', async () => {
    const answer = await run([{ state: 'waiting' }, signedIn(1)])
    assert.equal(answer?.state, 'signedIn')
  })

  it('drops an answer that came after cancelling', async () => {
    assert.equal(await run([signedIn(1)], 1), undefined)
  })

  it('gives up at the deadline', async () => {
    assert.deepEqual(await run([], Infinity, 3), { state: 'expired' })
  })

  it('does not ask once the deadline passed during the pause', async () => {
    const answer = await run([{ state: 'waiting' }, signedIn(1)], Infinity, 2)
    assert.deepEqual(answer, { state: 'expired' })
  })
})
