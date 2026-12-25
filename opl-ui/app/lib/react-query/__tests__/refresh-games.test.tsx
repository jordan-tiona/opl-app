import { jest } from '@jest/globals'
import { QueryClient, QueryClientProvider, type UseMutationResult } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'

const done = async () => ({ match_id: 5 })

jest.unstable_mockModule('~/lib/env', () => ({ env: {}, DEMO_MODE: false }))
jest.unstable_mockModule('~/lib/api', () => ({
    api: {
        matches: { complete: done, rescore: done },
        payments: { confirm: done },
        sessions: { update: done },
    },
}))

// Imported after the mocks, so they get the mocked API
const { queryKeys, useCompleteMatch, useConfirmPayment, useRescoreMatch, useUpdateSession } =
    await import('~/lib/react-query')

const game = { winner_id: 1, loser_id: 2, balls_remaining: 3 }

/** Runs the mutation, and says which of the loaded games it refreshes */
const refreshed = async <T,>(useHook: () => UseMutationResult<unknown, Error, T>, input: T) => {
    const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
    const keys = { match: queryKeys.games(5), player: ['games', 'player', 1] }

    Object.values(keys).forEach((key) => queryClient.setQueryData(key, []))
    const { result } = renderHook(useHook, { wrapper })

    act(() => result.current.mutate(input))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    return Object.entries(keys)
        .filter(([, key]) => queryClient.getQueryState(key)?.isInvalidated)
        .map(([name]) => name)
}

// A player's pages show the games from their own list, not from each match
describe("refreshes the match's games and the players' lists", () => {
    it('when an admin finishes a match', async () => {
        expect(await refreshed(useCompleteMatch, { id: 5, games: [game] })).toEqual([
            'match',
            'player',
        ])
    })

    it('when an admin edits the scores', async () => {
        expect(await refreshed(useRescoreMatch, { id: 5, games: [game] })).toEqual([
            'match',
            'player',
        ])
    })

    it('when dues are confirmed, which can finish the match', async () => {
        expect(await refreshed(useConfirmPayment, { matchId: 5, playerId: 1 })).toEqual([
            'match',
            'player',
        ])
    })

    it("when a session's dues are dropped, which finishes the ones waiting for them", async () => {
        const data = { name: 'Winter', match_time: null, dues: 0, active: true, division_ids: [1] }

        expect(await refreshed(useUpdateSession, { id: 1, data })).toEqual(['match', 'player'])
    })
})
