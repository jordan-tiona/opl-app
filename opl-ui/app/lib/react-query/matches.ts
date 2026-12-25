import {
    useQuery,
    useMutation,
    useQueryClient,
    type UseQueryResult,
    type UseMutationResult,
} from '@tanstack/react-query'

import {
    api,
    type GameInput,
    type Match,
    type ScheduleInput,
    type SchedulePreview,
} from '~/lib'

import { queryKeys } from './query-keys'

export const useMatches = (params: {
    start_date?: string
    end_date?: string
    player_id?: number
    session_id?: number
    division_id?: number
    completed?: boolean
}): UseQueryResult<Match[]> => {
    return useQuery({
        queryKey: queryKeys.matches(params),
        queryFn: () => api.matches.list(params),
        enabled: !!(params.start_date ?? params.player_id ?? params.session_id ?? params.division_id),
    })
}

/** Matches waiting on the admin, in any session. Admins only. */
export const useMatchesToSettle = (): UseQueryResult<Match[]> => {
    return useQuery({
        queryKey: queryKeys.matchesToSettle,
        queryFn: api.matches.toSettle,
    })
}

export const useMatch = (id: number): UseQueryResult<Match> => {
    return useQuery({
        queryKey: queryKeys.match(id),
        queryFn: () => api.matches.get(id),
        enabled: !!id,
        select: (data) => data[0], // API returns array, we want single match
    })
}

export const useCompleteMatch = (): UseMutationResult<
    Match,
    Error,
    { id: number; games: GameInput[] }
> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ id, games }: { id: number; games: GameInput[] }) =>
            api.matches.complete(id, games),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['matches'] })
            // The players' own lists of games too, and later games whose ratings change with these
            queryClient.invalidateQueries({ queryKey: ['games'] })
            queryClient.invalidateQueries({ queryKey: queryKeys.players })
            queryClient.invalidateQueries({ queryKey: ['scores'] })
        },
    })
}

export const useRescoreMatch = (): UseMutationResult<
    Match,
    Error,
    { id: number; games: GameInput[] }
> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ id, games }: { id: number; games: GameInput[] }) =>
            api.matches.rescore(id, games),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['matches'] })
            // The players' own lists of games too, and later games whose ratings change with these
            queryClient.invalidateQueries({ queryKey: ['games'] })
            queryClient.invalidateQueries({ queryKey: queryKeys.players })
            queryClient.invalidateQueries({ queryKey: ['scores'] })
        },
    })
}

/** A mutation, because each call draws a new schedule. It saves nothing. */
export const usePreviewRoundRobin = (): UseMutationResult<SchedulePreview, Error, ScheduleInput> =>
    useMutation({ mutationFn: (data: ScheduleInput) => api.matches.previewRoundRobin(data) })

export const useScheduleRoundRobin = (): UseMutationResult<
    Match[],
    Error,
    ScheduleInput
> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (data: ScheduleInput) => api.matches.scheduleRoundRobin(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['matches'] })
            // A session's start and end dates come from its matches
            queryClient.invalidateQueries({ queryKey: queryKeys.sessions })
        },
    })
}

export const useMarkIncompletedMatch = (): UseMutationResult<Match, Error, number> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (id: number) => api.matches.markIncompleted(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['matches'] })
        },
    })
}

export const useDeleteMatch = (): UseMutationResult<void, Error, number> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (id: number) => api.matches.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['matches'] })
            queryClient.invalidateQueries({ queryKey: ['scores'] })
        },
    })
}
