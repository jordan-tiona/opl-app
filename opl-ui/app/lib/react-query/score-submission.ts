import {
    type QueryClient,
    useMutation,
    type UseMutationResult,
    useQuery,
    useQueryClient,
    type UseQueryResult,
} from '@tanstack/react-query'
import { useCallback } from 'react'

import {
    api,
    type DisputeResolution,
    type GameInput,
    type Match,
    type MatchScoreSubmission,
    type ScoreSubmissionResponse,
} from '~/lib'

import { queryKeys } from './query-keys'

/** Refreshes what a score changes. One that's confirmed can complete the match right away, which
 * also changes the players' ratings and the standings. */
const refreshScore = (queryClient: QueryClient, matchId: number) => {
    queryClient.invalidateQueries({ queryKey: queryKeys.scoreSubmission(matchId) })
    queryClient.invalidateQueries({ queryKey: ['matches'] })
    queryClient.invalidateQueries({ queryKey: ['games'] })
    // A buy-in can pay the dues for it
    queryClient.invalidateQueries({ queryKey: ['payments'] })
    queryClient.invalidateQueries({ queryKey: queryKeys.players })
    queryClient.invalidateQueries({ queryKey: ['scores'] })
}

/** For when the score turns out to be settled, by the opponent or an admin. */
export const useRefreshScore = (matchId: number): (() => void) => {
    const queryClient = useQueryClient()

    return useCallback(() => refreshScore(queryClient, matchId), [queryClient, matchId])
}

export const useMatchScoreSubmission = (matchId: number): UseQueryResult<ScoreSubmissionResponse> => {
    return useQuery({
        queryKey: queryKeys.scoreSubmission(matchId),
        queryFn: () => api.scoreSubmissions.get(matchId),
        enabled: !!matchId,
        refetchInterval: 30_000,
    })
}

/** Both players' submitted scores. Admins only. */
export const useMatchSubmissions = (matchId: number): UseQueryResult<MatchScoreSubmission[]> => {
    return useQuery({
        queryKey: queryKeys.matchSubmissions(matchId),
        queryFn: () => api.scoreSubmissions.listForMatch(matchId),
        enabled: !!matchId,
    })
}

/** Settles a disputed score: one player's score or a void, and any strikes. Admins only. */
export const useResolveDispute = (): UseMutationResult<
    Match,
    Error,
    { matchId: number; resolution: DisputeResolution }
> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ matchId, resolution }) => api.scoreSubmissions.resolve(matchId, resolution),
        onSuccess: (_, { matchId }) => {
            // Also each player's record of disputes and strikes
            refreshScore(queryClient, matchId)
            // A third strike forfeits the session
            queryClient.invalidateQueries({ queryKey: queryKeys.sessions })
        },
    })
}

/** Agrees to the score the opponent sent, which confirms it. */
export const useAcceptScore = (): UseMutationResult<
    ScoreSubmissionResponse,
    Error,
    { matchId: number; submissionId: number }
> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ matchId, submissionId }) =>
            api.scoreSubmissions.accept(matchId, submissionId),
        onSuccess: (response, { matchId }) =>
            queryClient.setQueryData(queryKeys.scoreSubmission(matchId), response),
        // Also after an error: the opponent may have changed their score
        onSettled: (_data, _error, { matchId }) => refreshScore(queryClient, matchId),
    })
}

export const useSubmitMatchScore = (): UseMutationResult<ScoreSubmissionResponse, Error, { matchId: number; games: GameInput[] }> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ matchId, games }: { matchId: number; games: GameInput[] }) =>
            api.scoreSubmissions.submit(matchId, games),
        onSuccess: (response, { matchId }) => {
            // Shown right away, so there's no moment to send it twice
            queryClient.setQueryData(queryKeys.scoreSubmission(matchId), response)
            refreshScore(queryClient, matchId)
        },
    })
}
