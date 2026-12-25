import { jest } from '@jest/globals'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'

const response = { my_submission: null, opponent_submitted: true, opponent_submission: null }

jest.unstable_mockModule('~/lib/env', () => ({ env: {}, DEMO_MODE: false }))
jest.unstable_mockModule('~/lib/api', () => ({
    api: { scoreSubmissions: { accept: async () => response, submit: async () => response } },
}))

// Imported after the mocks, so they get the mocked API
const { queryKeys, useAcceptScore, useSubmitMatchScore } = await import('~/lib/react-query')

const setup = () => {
    const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )

    return { queryClient, wrapper }
}

// Either can confirm the score, and the API then completes a match that isn't waiting for dues
const changed = [
    ['the match', queryKeys.match(5)],
    ['its games', queryKeys.games(5)],
    ["the players' ratings", queryKeys.allPlayers],
    ['the standings', queryKeys.scores(1)],
] as const

describe.each(changed)('a score refreshes %s', (_, queryKey) => {
    it('when it is accepted', async () => {
        const { queryClient, wrapper } = setup()

        queryClient.setQueryData(queryKey, [])
        const { result } = renderHook(() => useAcceptScore(), { wrapper })

        act(() => result.current.mutate({ matchId: 5, submissionId: 9 }))
        await waitFor(() => expect(result.current.isSuccess).toBe(true))
        expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true)
    })

    it('when it is sent', async () => {
        const { queryClient, wrapper } = setup()

        queryClient.setQueryData(queryKey, [])
        const { result } = renderHook(() => useSubmitMatchScore(), { wrapper })

        act(() => result.current.mutate({ matchId: 5, games: [] }))
        await waitFor(() => expect(result.current.isSuccess).toBe(true))
        expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true)
    })
})
