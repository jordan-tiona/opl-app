import { jest } from '@jest/globals'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'

import type { MatchChatSummary, Message } from '~/lib'

const markChatRead = jest.fn()
const markMessageRead = jest.fn()

jest.unstable_mockModule('~/lib/env', () => ({ env: {}, DEMO_MODE: true }))
jest.unstable_mockModule('~/lib/api', () => ({
    api: {
        matchChats: { markRead: markChatRead },
        messages: { markRead: markMessageRead },
    },
}))

// Imported after the mocks, so they see the demo
const { queryKeys, useMarkMatchChatRead, useMarkMessageRead } = await import('~/lib/react-query')

const setup = () => {
    const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )

    return { queryClient, wrapper }
}

// The demo can't save anything, so reading a message there must not call the API, which
// would turn it away with an error toast
describe('in the demo', () => {
    it('marks a match chat read without saving it', async () => {
        const { queryClient, wrapper } = setup()

        queryClient.setQueryData<Partial<MatchChatSummary>[]>(queryKeys.matchChats, [
            { match_id: 1, unread_count: 2 },
            { match_id: 2, unread_count: 1 },
        ])
        const { result } = renderHook(() => useMarkMatchChatRead(1), { wrapper })

        act(() => result.current.mutate(99))
        await waitFor(() => expect(result.current.isSuccess).toBe(true))

        expect(markChatRead).not.toHaveBeenCalled()
        expect(queryClient.getQueryData(queryKeys.matchChats)).toEqual([
            { match_id: 1, unread_count: 0 },
            { match_id: 2, unread_count: 1 },
        ])
    })

    it('marks an announcement read without saving it', async () => {
        const { queryClient, wrapper } = setup()

        queryClient.setQueryData<Partial<Message>[]>(queryKeys.messages, [
            { message_id: 1, is_read: false },
            { message_id: 2, is_read: false },
        ])
        const { result } = renderHook(() => useMarkMessageRead(), { wrapper })

        act(() => result.current.mutate(2))
        await waitFor(() => expect(result.current.isSuccess).toBe(true))

        expect(markMessageRead).not.toHaveBeenCalled()
        expect(queryClient.getQueryData(queryKeys.messages)).toEqual([
            { message_id: 1, is_read: false },
            { message_id: 2, is_read: true },
        ])
    })
})
