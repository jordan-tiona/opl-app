import {
    useQuery,
    useMutation,
    useQueryClient,
    type UseQueryResult,
    type UseMutationResult,
} from '@tanstack/react-query'

import {
    api,
    type Division,
    type Player,
    type PlayerInput,
    type PlayerRecord,
    type Strike,
} from '~/lib'

import { queryKeys } from './query-keys'

export const usePlayers = (): UseQueryResult<Player[]> => {
    return useQuery({
        queryKey: queryKeys.players,
        queryFn: api.players.list,
    })
}

/** Removed players too, to name them in their matches */
export const useAllPlayers = (): UseQueryResult<Player[]> => {
    return useQuery({
        queryKey: queryKeys.allPlayers,
        queryFn: api.players.listAll,
    })
}

export const usePlayer = (id: number): UseQueryResult<Player> => {
    return useQuery({
        queryKey: queryKeys.player(id),
        queryFn: () => api.players.get(id),
        enabled: !!id,
    })
}

/** The player's score mismatches, disputes and strikes. Admins only. */
export const usePlayerRecord = (id: number): UseQueryResult<PlayerRecord> => {
    return useQuery({
        queryKey: queryKeys.playerRecord(id),
        queryFn: () => api.players.record(id),
        enabled: !!id,
    })
}

/** Takes a strike back. It stays on the record, marked as removed. */
export const useRemoveStrike = (): UseMutationResult<Strike, Error, number> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (id: number) => api.strikes.remove(id),
        onSuccess: (strike) => {
            queryClient.invalidateQueries({ queryKey: queryKeys.playerRecord(strike.player_id) })
            // Under three strikes, a player who forfeited is back in the session
            queryClient.invalidateQueries({ queryKey: ['matches'] })
            queryClient.invalidateQueries({ queryKey: ['scores'] })
            queryClient.invalidateQueries({ queryKey: queryKeys.sessions })
        },
    })
}

export const useCreatePlayer = (): UseMutationResult<
    Player,
    Error,
    PlayerInput
> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (data: PlayerInput) => api.players.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: queryKeys.players })
            // They're on the list of who still has to pay
            queryClient.invalidateQueries({ queryKey: queryKeys.buyIns })
        },
    })
}

/** Emails a player how to sign in and how the league works. */
export const useWelcomePlayer = (): UseMutationResult<{ message: string }, Error, number> =>
    useMutation({ mutationFn: (id: number) => api.players.welcome(id) })

export const usePlayerDivisions = (playerId: number, active?: boolean): UseQueryResult<Division[]> => {
    return useQuery({
        queryKey: queryKeys.playerDivisions(playerId),
        queryFn: () => api.players.getDivisions(playerId, { active }),
        enabled: !!playerId,
    })
}

export const useUpdatePlayer = (): UseMutationResult<
    Player,
    Error,
    { id: number; data: Partial<Player> }
> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ id, data }: { id: number; data: Partial<Player> }) =>
            api.players.update(id, data),
        onSuccess: (_, { id }) => {
            queryClient.invalidateQueries({ queryKey: queryKeys.players })
            queryClient.invalidateQueries({ queryKey: queryKeys.player(id) })
            // A new rating changes the weights of their upcoming matches
            queryClient.invalidateQueries({ queryKey: ['matches'] })
        },
    })
}

export const useDeletePlayer = (): UseMutationResult<void, Error, number> => {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (id: number) => api.players.delete(id),
        onSuccess: (_, id) => {
            // Not the player themselves: their page is still open, and they can't be loaded again
            queryClient.invalidateQueries({
                queryKey: queryKeys.players,
                predicate: ({ queryKey }) => queryKey[1] !== id,
            })
            // Their remaining matches become byes for their opponents
            queryClient.invalidateQueries({ queryKey: ['matches'] })
            queryClient.invalidateQueries({ queryKey: ['scores'] })
        },
    })
}
