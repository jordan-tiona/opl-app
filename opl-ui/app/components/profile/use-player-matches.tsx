import { useState } from 'react'

import { PaymentDialog } from '~/components/matches'
import { MatchChatDialog } from '~/components/messages'
import {
    formatWeekStart,
    type Game,
    getWeekNumber,
    type Match,
    type Payment,
    type Player,
    type Session,
} from '~/lib'
import {
    useAllPlayers,
    useGames,
    useMatchChats,
    useMatches,
    usePlayerPayments,
    useSessions,
} from '~/lib/react-query'

export interface PlayerMatchData {
    isLoading: boolean
    matches: Match[]
    myPayments: Payment[]
    sessionOf: (match: Match) => Session | undefined
    /** The match's games, once it's complete */
    gamesOf: (match: Match) => Game[]
    /** The player's own payment */
    paymentFor: (match: Match) => Payment | undefined
    /** In dollars */
    duesFor: (match: Match) => number
    opponentOf: (match: Match) => { first_name: string; last_name: string }
    nameOf: (match: Match) => string
    /** "Week 5", or for a session without a start date, "Dec 14" */
    weekOf: (match: Match) => string
    unreadOf: (match: Match) => number
    openPayment: (match: Match) => void
    openChat: (match: Match) => void
    /** The dialogs those open, for the page to show */
    dialogs: React.ReactNode
}

/** A player's matches, with what goes with each one. */
export const usePlayerMatches = (player: Player): PlayerMatchData => {
    const playerId = player.player_id
    const [paying, setPaying] = useState<Match | null>(null)
    const [chatting, setChatting] = useState<Match | null>(null)
    const { data: players, isLoading: playersLoading } = useAllPlayers()
    const { data: matches, isLoading: matchesLoading } = useMatches({ player_id: playerId })
    const { data: payments, isLoading: paymentsLoading } = usePlayerPayments(playerId)
    const { data: games } = useGames({ player_id: playerId })
    const { data: chats } = useMatchChats()
    // Ended ones too, for older matches
    const { data: sessions } = useSessions({ include_deleted: true })

    const myPayments = payments?.filter((p) => p.player_id === playerId) ?? []
    const sessionOf = (match: Match) => sessions?.find((s) => s.session_id === match.session_id)
    const duesFor = (match: Match) => sessionOf(match)?.dues ?? 10
    const opponentOf = (match: Match) => {
        const id = match.player1_id === playerId ? match.player2_id : match.player1_id

        return (
            players?.find((p) => p.player_id === id) ?? { first_name: 'Player', last_name: `#${id}` }
        )
    }
    const nameOf = (match: Match) => {
        const { first_name, last_name } = opponentOf(match)

        return `${first_name} ${last_name}`
    }

    return {
        isLoading: playersLoading || matchesLoading || paymentsLoading,
        matches: matches ?? [],
        myPayments,
        sessionOf,
        gamesOf: (match) => games?.filter((g) => g.match_id === match.match_id) ?? [],
        paymentFor: (match) => myPayments.find((p) => p.match_id === match.match_id),
        duesFor,
        opponentOf,
        nameOf,
        weekOf: (match) => {
            const number = getWeekNumber(match.scheduled_date, sessionOf(match))

            return number ? `Week ${number}` : formatWeekStart(match.scheduled_date)
        },
        unreadOf: (match) => chats?.find((c) => c.match_id === match.match_id)?.unread_count ?? 0,
        openPayment: setPaying,
        openChat: setChatting,
        dialogs: (
            <>
                {paying && (
                    <PaymentDialog
                        open
                        currentPlayer={player}
                        dues={duesFor(paying)}
                        match={paying}
                        opponentName={nameOf(paying)}
                        onClose={() => setPaying(null)}
                    />
                )}
                {chatting && (
                    <MatchChatDialog
                        matchId={chatting.match_id}
                        onClose={() => setChatting(null)}
                    />
                )}
            </>
        ),
    }
}
