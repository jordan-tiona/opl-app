import {
    useQuery,
    useMutation,
    useQueryClient,
    type UseQueryResult,
    type UseMutationResult,
} from '@tanstack/react-query'

import { api } from '../api'
import { DEMO_MODE } from '../env'
import type { MatchChat, MatchChatSummary, MatchMessage } from '../types'

import { queryKeys } from './query-keys'

/** The signed-in player's chats, checked every minute for new messages. */
export const useMatchChats = (): UseQueryResult<MatchChatSummary[]> => {
    return useQuery({
        queryKey: queryKeys.matchChats,
        queryFn: api.matchChats.list,
        // Nothing changes in the demo, and refetching would undo chats marked read on this visit
        refetchInterval: DEMO_MODE ? false : 60_000,
        staleTime: DEMO_MODE ? Infinity : 0,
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

export const useSendMatchMessage = (
    matchId: number,
): UseMutationResult<MatchMessage, Error, string> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (body: string) => api.matchChats.send(matchId, body),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.matchChats }),
    })
}

export const useMarkMatchChatRead = (matchId: number): UseMutationResult<void, Error, number> => {
    const queryClient = useQueryClient()

    // The demo can't save anything, so it clears the unread dot for this visit only
    const clearUnread = async (): Promise<void> => {
        queryClient.setQueryData<MatchChatSummary[]>(queryKeys.matchChats, (chats) =>
            chats?.map((c) => (c.match_id === matchId ? { ...c, unread_count: 0 } : c)),
        )
    }

    return useMutation({
        mutationFn: DEMO_MODE
            ? clearUnread
            : (upTo: number) => api.matchChats.markRead(matchId, upTo),
        onSuccess: () => {
            if (!DEMO_MODE) {
                queryClient.invalidateQueries({ queryKey: queryKeys.matchChats, exact: true })
            }
        },
    })
}
