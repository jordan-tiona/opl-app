import {
    useMutation,
    type UseMutationResult,
    useQuery,
    useQueryClient,
    type UseQueryResult,
} from '@tanstack/react-query'

import { api, type MyBuyIn, type PendingBuyIn, type PlayerBuyIn } from '~/lib'

import { queryKeys } from './query-keys'

/** What the signed-in player still has to pay to join, if anything. */
export const useMyBuyIn = (enabled = true): UseQueryResult<MyBuyIn | null> =>
    useQuery({ queryKey: queryKeys.myBuyIn, queryFn: () => api.buyIns.mine(), enabled })

/**
 * Every new player of a session, paid or not. With null, the players who aren't in a session yet.
 * Admins only.
 */
export const useSessionBuyIns = (sessionId: number | null): UseQueryResult<PlayerBuyIn[]> =>
    useQuery({
        queryKey: queryKeys.sessionBuyIns(sessionId),
        queryFn: () => api.buyIns.list(sessionId),
        staleTime: 0,
    })

/** Buy-ins waiting for an admin to confirm. Admins only. */
export const usePendingBuyIns = (): UseQueryResult<PendingBuyIn[]> =>
    useQuery({
        queryKey: queryKeys.pendingBuyIns,
        queryFn: () => api.buyIns.listPending(),
        staleTime: 0,
    })

export const useReportBuyIn = (): UseMutationResult<
    unknown,
    Error,
    { sessionId: number | null; paymentMethod: string }
> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ sessionId, paymentMethod }) => api.buyIns.report(sessionId, paymentMethod),
        // Shown as sent once the page has it, so there's no moment to send it twice
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.buyIns }),
    })
}

export const useConfirmBuyIn = (): UseMutationResult<
    unknown,
    Error,
    { sessionId: number | null; playerId: number }
> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ sessionId, playerId }) => api.buyIns.confirm(sessionId, playerId),
        onSuccess: () => {
            // It can pay for matches that were waiting for dues, which completes them. A player who
            // joined late now needs a schedule.
            for (const key of ['payments', 'matches', 'games', 'players', 'scores', 'sessions']) {
                queryClient.invalidateQueries({ queryKey: [key] })
            }

            return queryClient.invalidateQueries({ queryKey: queryKeys.buyIns })
        },
    })
}

/** Lets a new player join without a buy-in, or takes that back. */
export const useWaiveBuyIn = (): UseMutationResult<
    unknown,
    Error,
    { sessionId: number | null; playerId: number; waived: boolean }
> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ sessionId, playerId, waived }) =>
            api.buyIns.waive(sessionId, playerId, waived),
        onSuccess: () => {
            // A player who joined late now needs a schedule
            queryClient.invalidateQueries({ queryKey: ['sessions'] })

            return queryClient.invalidateQueries({ queryKey: queryKeys.buyIns })
        },
    })
}
