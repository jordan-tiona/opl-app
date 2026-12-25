import { useMutation, useQuery, useQueryClient, type UseMutationResult, type UseQueryResult } from '@tanstack/react-query'

import { api, type Payment, type PaymentMethods, type PendingPayment } from '~/lib'

import { queryKeys } from './query-keys'

export const usePaymentMethods = (): UseQueryResult<PaymentMethods> => {
    return useQuery({
        queryKey: queryKeys.paymentMethods,
        queryFn: () => api.payments.methods(),
    })
}

/** Payments waiting for an admin to confirm. Admins only. */
export const usePendingPayments = (): UseQueryResult<PendingPayment[]> => {
    return useQuery({
        queryKey: queryKeys.pendingPayments,
        queryFn: () => api.payments.listPending(),
        staleTime: 0,
    })
}

export const useMatchPayments = (matchId: number): UseQueryResult<Payment[]> => {
    return useQuery({
        queryKey: queryKeys.payments(matchId),
        queryFn: () => api.payments.listForMatch(matchId),
        enabled: !!matchId,
    })
}

export const usePlayerPayments = (playerId: number): UseQueryResult<Payment[]> => {
    return useQuery({
        queryKey: queryKeys.playerPayments(playerId),
        queryFn: () => api.payments.listForPlayer(playerId),
        enabled: !!playerId,
    })
}

export const useReportPayment = (): UseMutationResult<Payment, Error, { matchId: number; paymentMethod: string }> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ matchId, paymentMethod }: { matchId: number; paymentMethod: string }) =>
            api.payments.report(matchId, paymentMethod),
        onSuccess: (data) => {
            queryClient.invalidateQueries({ queryKey: queryKeys.payments(data.match_id) })
            queryClient.invalidateQueries({ queryKey: ['payments', 'player'] })
        },
    })
}

export const useConfirmPayment = (): UseMutationResult<Payment, Error, { matchId: number; playerId: number }> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ matchId, playerId }: { matchId: number; playerId: number }) =>
            api.payments.confirm(matchId, playerId),
        onSuccess: (data) => {
            queryClient.invalidateQueries({ queryKey: queryKeys.payments(data.match_id) })
            queryClient.invalidateQueries({ queryKey: queryKeys.pendingPayments })
            queryClient.invalidateQueries({ queryKey: ['payments', 'player'] })
            // The second confirmation completes the match
            queryClient.invalidateQueries({ queryKey: ['matches'] })
            queryClient.invalidateQueries({ queryKey: ['games'] })
            queryClient.invalidateQueries({ queryKey: queryKeys.players })
            queryClient.invalidateQueries({ queryKey: ['scores'] })
        },
    })
}
