import {
    useQuery,
    useMutation,
    useQueryClient,
    type UseQueryResult,
    type UseMutationResult,
} from '@tanstack/react-query'

import { api } from '../api'
import { DEMO_MODE } from '../env'
import type { Message, MessageInput } from '../types'

import { queryKeys } from './query-keys'

export const useMessages = (): UseQueryResult<Message[]> => {
    return useQuery({
        queryKey: queryKeys.messages,
        queryFn: api.messages.list,
        // Refetching in the demo would undo messages marked read on this visit
        staleTime: DEMO_MODE ? Infinity : 0,
    })
}

export const useMessage = (id: number): UseQueryResult<Message> => {
    return useQuery({
        queryKey: queryKeys.message(id),
        queryFn: () => api.messages.get(id),
        enabled: !!id,
    })
}

export const useCreateMessage = (): UseMutationResult<Message, Error, MessageInput> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (data: MessageInput) => api.messages.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: queryKeys.messages })
        },
    })
}

export const useMarkMessageRead = (): UseMutationResult<void, Error, number> => {
    const queryClient = useQueryClient()

    // The demo can't save anything, so it marks the message read for this visit only
    const markReadHere = async (id: number): Promise<void> => {
        queryClient.setQueryData<Message[]>(queryKeys.messages, (messages) =>
            messages?.map((m) => (m.message_id === id ? { ...m, is_read: true } : m)),
        )
    }

    return useMutation({
        mutationFn: DEMO_MODE ? markReadHere : (id: number) => api.messages.markRead(id),
        onSuccess: () => {
            if (!DEMO_MODE) {
                queryClient.invalidateQueries({ queryKey: queryKeys.messages })
            }
        },
    })
}

export const useDeleteMessage = (): UseMutationResult<void, Error, number> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (id: number) => api.messages.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: queryKeys.messages })
        },
    })
}
