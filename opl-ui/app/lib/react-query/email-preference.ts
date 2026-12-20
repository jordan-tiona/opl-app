import { useMutation, useQuery, useQueryClient, type UseMutationResult, type UseQueryResult } from '@tanstack/react-query'

import { api } from '../api'
import type { EmailPreference } from '../types'

import { queryKeys } from './query-keys'

export const useEmailPreference = (token: string): UseQueryResult<EmailPreference> => {
    return useQuery({
        queryKey: queryKeys.emailPreference(token),
        queryFn: () => api.emailPreference.get(token),
        enabled: !!token,
    })
}

export const useSetEmailPreference = (token: string): UseMutationResult<EmailPreference, Error, boolean> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (subscribed: boolean) => api.emailPreference.set(token, subscribed),
        onSuccess: (data) => {
            queryClient.setQueryData(queryKeys.emailPreference(token), data)
            // The same setting shows on the player's profile
            queryClient.invalidateQueries({ queryKey: queryKeys.players })
        },
    })
}
