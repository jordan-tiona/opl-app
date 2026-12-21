import { useMutation, useQuery, useQueryClient, type UseMutationResult, type UseQueryResult } from '@tanstack/react-query'

import {
    api,
    type GameInput,
    type Match,
    type MatchScoreSubmission,
    type ScoreSubmissionResponse,
} from '~/lib'

import { queryKeys } from './query-keys'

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

export const useAcceptSubmission = (): UseMutationResult<Match, Error, { matchId: number; submissionId: number }> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ matchId, submissionId }: { matchId: number; submissionId: number }) =>
            api.scoreSubmissions.accept(matchId, submissionId),
        onSuccess: (_, { matchId }) => {
            queryClient.invalidateQueries({ queryKey: queryKeys.scoreSubmission(matchId) })
            queryClient.invalidateQueries({ queryKey: ['matches'] })
            queryClient.invalidateQueries({ queryKey: queryKeys.games(matchId) })
            queryClient.invalidateQueries({ queryKey: queryKeys.players })
            queryClient.invalidateQueries({ queryKey: ['scores'] })
        },
    })
}

export const useSubmitMatchScore = (): UseMutationResult<ScoreSubmissionResponse, Error, { matchId: number; games: GameInput[] }> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ matchId, games }: { matchId: number; games: GameInput[] }) =>
            api.scoreSubmissions.submit(matchId, games),
        onSuccess: (_, { matchId }) => {
            queryClient.invalidateQueries({ queryKey: queryKeys.scoreSubmission(matchId) })
            queryClient.invalidateQueries({ queryKey: ['matches'] })
        },
    })
}
