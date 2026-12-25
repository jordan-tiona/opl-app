import {
    useQuery,
    useMutation,
    useQueryClient,
    type UseQueryResult,
    type UseMutationResult,
} from '@tanstack/react-query'

import {
    api,
    type DivisionStandings,
    type Forfeit,
    type Session,
    type SessionInput,
    type SessionListParams,
    type SessionUpdateInput,
    type UnscheduledPlayers,
} from '~/lib'

import { queryKeys } from './query-keys'

export const useSessions = (params?: SessionListParams): UseQueryResult<Session[]> => {
    return useQuery({
        queryKey: queryKeys.sessionList(params),
        queryFn: () => api.sessions.list(params),
    })
}

export const useSession = (id: number): UseQueryResult<Session> => {
    return useQuery({
        queryKey: queryKeys.session(id),
        queryFn: () => api.sessions.get(id),
        enabled: !!id,
    })
}

/** Players who need a new schedule to get any matches. Admins only. */
export const useUnscheduledPlayers = (): UseQueryResult<UnscheduledPlayers[]> => {
    return useQuery({
        queryKey: queryKeys.unscheduledPlayers,
        queryFn: () => api.sessions.unscheduled(),
        staleTime: 0,
    })
}

/** A session's standings by division, including divisions and players deleted since */
export const useSessionStandings = (id: number): UseQueryResult<DivisionStandings[]> => {
    return useQuery({
        queryKey: queryKeys.sessionStandings(id),
        queryFn: () => api.sessions.standings(id),
        enabled: !!id,
    })
}

/** The players who have forfeited the rest of the session */
export const useSessionForfeits = (id: number): UseQueryResult<Forfeit[]> => {
    return useQuery({
        queryKey: queryKeys.sessionForfeits(id),
        queryFn: () => api.sessions.forfeits(id),
        enabled: !!id,
    })
}

export const useCreateSession = (): UseMutationResult<
    Session,
    Error,
    SessionInput
> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (data: SessionInput) => api.sessions.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: queryKeys.sessions })
        },
    })
}

export const useUpdateSession = (): UseMutationResult<
    Session,
    Error,
    { id: number; data: SessionUpdateInput }
> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ id, data }: { id: number; data: SessionUpdateInput }) =>
            api.sessions.update(id, data),
        onSuccess: (session, { id }) => {
            // Shown right away, so the old values don't come back for a moment
            queryClient.setQueryData(queryKeys.session(id), session)
            queryClient.invalidateQueries({ queryKey: queryKeys.sessions })
            queryClient.invalidateQueries({ queryKey: queryKeys.session(id) })
            // Changing the match time or the divisions changes the matches, and dropping the dues
            // completes the ones waiting for them
            queryClient.invalidateQueries({ queryKey: ['matches'] })
            queryClient.invalidateQueries({ queryKey: ['games'] })
            queryClient.invalidateQueries({ queryKey: queryKeys.players })
            queryClient.invalidateQueries({ queryKey: ['scores'] })
        },
    })
}

export const useDeleteSession = (): UseMutationResult<void, Error, number> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (id: number) => api.sessions.delete(id),
        onSuccess: (_, id) => {
            queryClient.invalidateQueries({ queryKey: queryKeys.sessions })
            queryClient.invalidateQueries({ queryKey: queryKeys.session(id) })
            queryClient.invalidateQueries({ queryKey: ['matches'] })
        },
    })
}
