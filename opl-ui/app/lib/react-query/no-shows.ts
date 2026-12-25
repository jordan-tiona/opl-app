import {
    useMutation,
    type UseMutationResult,
    useQuery,
    useQueryClient,
    type UseQueryResult,
} from '@tanstack/react-query'

import { api, type Match, type NoShowCase, type NoShowDecision } from '~/lib'

import { queryKeys } from './query-keys'

/** Matches with a report that's waiting for the admin. Admins only. */
export const useNoShowCases = (): UseQueryResult<NoShowCase[]> =>
    useQuery({
        queryKey: queryKeys.noShowCases,
        queryFn: () => api.noShows.list(),
        staleTime: 0,
    })

/** Matches whose week ended without a score, for the admin to follow up on. Admins only. */
export const useMatchesNotPlayed = (): UseQueryResult<Match[]> =>
    useQuery({
        queryKey: queryKeys.matchesNotPlayed,
        queryFn: () => api.noShows.notPlayed(),
        staleTime: 0,
    })

/** The matches the signed-in player has reported that the admin hasn't decided on. */
export const useMyNoShows = (enabled = true): UseQueryResult<number[]> =>
    useQuery({ queryKey: queryKeys.myNoShows, queryFn: () => api.noShows.mine(), enabled })

export const useReportNoShow = (): UseMutationResult<
    unknown,
    Error,
    { matchId: number; note: string }
> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ matchId, note }) => api.noShows.report(matchId, note),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.noShows }),
    })
}

export const useSettleNoShow = (): UseMutationResult<
    Match,
    Error,
    { matchId: number; decision: NoShowDecision }
> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ matchId, decision }) => api.noShows.settle(matchId, decision),
        onSuccess: () => {
            // The bye counts in the standings, the strike is on the player's record, and a third
            // one forfeits the session
            for (const key of ['matches', 'scores', 'players', 'sessions']) {
                queryClient.invalidateQueries({ queryKey: [key] })
            }

            return queryClient.invalidateQueries({ queryKey: queryKeys.noShows })
        },
    })
}
