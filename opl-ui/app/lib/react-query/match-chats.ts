import {
    useQuery,
    useMutation,
    useQueryClient,
    type UseQueryResult,
    type UseMutationResult,
} from '@tanstack/react-query'

import { api } from '../api'
import type { MatchChat, MatchChatSummary, MatchMessage } from '../types'

import { queryKeys } from './query-keys'

/** The signed-in player's chats, checked every minute for new messages. */
export const useMatchChats = (): UseQueryResult<MatchChatSummary[]> => {
    return useQuery({
        queryKey: queryKeys.matchChats,
        queryFn: api.matchChats.list,
        refetchInterval: 60_000,
    })
}

/** One chat, kept up to date while it is on screen. */
export const useMatchChat = (matchId: number): UseQueryResult<MatchChat> => {
    return useQuery({
        queryKey: queryKeys.matchChat(matchId),
        queryFn: () => api.matchChats.get(matchId),
        // Don't keep asking for a chat that couldn't be opened.
        refetchInterval: (query) => (query.state.data ? 5_000 : false),
        staleTime: 0,
    })
}

export const useSendMatchMessage = (matchId: number): UseMutationResult<MatchMessage, Error, string> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (body: string) => api.matchChats.send(matchId, body),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.matchChats }),
    })
}

export const useMarkMatchChatRead = (matchId: number): UseMutationResult<void, Error, number> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (upTo: number) => api.matchChats.markRead(matchId, upTo),
        onSuccess: () =>
            queryClient.invalidateQueries({ queryKey: queryKeys.matchChats, exact: true }),
    })
}
