import type { GameInput } from './types'
import { parseUtc } from './utils'

/** How far below zero fouls can take a player while they're keeping score */
export const LOWEST_BALLS = -15

/** The lowest a score can be once it's sent, the same as LOWEST_SCORE in the API */
export const LOWEST_SENT = -3

/** One game as entered on the score page: how many balls each player made. */
export interface GameScore {
    player1Score: number
    player2Score: number
}

/** Which player won the game, or null while neither has reached their weight. */
export const gameWinner = (game: GameScore, p1Weight: number, p2Weight: number): 1 | 2 | null => {
    if (game.player1Score === p1Weight && game.player2Score < p2Weight) {
        return 1
    }

    if (game.player2Score === p2Weight && game.player1Score < p1Weight) {
        return 2
    }

    return null
}

export interface ScoreTally {
    p1Wins: number
    p2Wins: number
    /** Every game has a winner and exactly one player reached the race, so it can be submitted. */
    complete: boolean
}

export const tallyGames = (
    games: GameScore[],
    p1Weight: number,
    p2Weight: number,
    race: number,
): ScoreTally => {
    const winners = games.map((g) => gameWinner(g, p1Weight, p2Weight))
    const p1Wins = winners.filter((w) => w === 1).length
    const p2Wins = winners.filter((w) => w === 2).length
    const allFinished = games.length > 0 && winners.every((w) => w !== null)

    return {
        p1Wins,
        p2Wins,
        complete:
            allFinished &&
            ((p1Wins === race && p2Wins < race) || (p2Wins === race && p1Wins < race)),
    }
}

/**
 * Turns the score page's games into what the API stores: a winner and the loser's balls left. A
 * loser who owes more balls than a score can have is sent with the lowest one.
 */
export const scoresToGameInputs = (
    games: GameScore[],
    p1Id: number,
    p2Id: number,
    p1Weight: number,
    p2Weight: number,
): GameInput[] =>
    games.map((g) =>
        g.player1Score === p1Weight
            ? { winner_id: p1Id, loser_id: p2Id, balls_remaining: p2Weight - Math.max(g.player2Score, LOWEST_SENT) }
            : { winner_id: p2Id, loser_id: p1Id, balls_remaining: p1Weight - Math.max(g.player1Score, LOWEST_SENT) },
    )

/** The reverse of scoresToGameInputs, for editing a score that was already submitted. */
export const gameInputsToScores = (
    games: GameInput[],
    p1Id: number,
    p1Weight: number,
    p2Weight: number,
): GameScore[] =>
    games.map((g) =>
        g.winner_id === p1Id
            ? { player1Score: p1Weight, player2Score: p2Weight - g.balls_remaining }
            : { player1Score: p1Weight - g.balls_remaining, player2Score: p2Weight },
    )

/** How a stored game went for one player: whether they won, and both ball counts, theirs first. */
export const describeGame = (
    game: Pick<GameInput, 'winner_id' | 'balls_remaining'>,
    playerId: number,
    [mine, theirs]: [number, number],
): { won: boolean; score: string; text: string } => {
    const won = game.winner_id === playerId
    // The winner reached their weight, and the loser was this many balls short
    const balls = won ? [mine, theirs - game.balls_remaining] : [mine - game.balls_remaining, theirs]

    const score = balls.join(' to ').replaceAll('-', '−')

    return { won, score, text: `${won ? 'Won' : 'Lost'} ${score}` }
}

const HOUR_MS = 60 * 60 * 1000

/** Scores that don't match go to the admin a day later. Null when there's no such time. */
export const hoursUntilAdminNotified = (
    needsReviewSince: string | null | undefined,
    now = new Date(),
): number | null => {
    if (!needsReviewSince) {
        return null
    }

    const deadline = parseUtc(needsReviewSince).getTime() + 24 * HOUR_MS

    return Math.max(0, Math.ceil((deadline - now.getTime()) / HOUR_MS))
}

const isStarted = (game: GameScore): boolean => game.player1Score !== 0 || game.player2Score !== 0

/**
 * Splits a draft into the games on the list and the one being played, which is the last one if
 * nobody has won it yet. Drafts from before the scoreboard can have others that aren't finished.
 */
export const splitDraft = (
    draft: GameScore[],
    p1Weight: number,
    p2Weight: number,
): { games: GameScore[]; current: GameScore } => {
    const started = draft.filter(isStarted)
    const last = started.at(-1)

    return last && gameWinner(last, p1Weight, p2Weight) === null
        ? { games: started.slice(0, -1), current: last }
        : { games: started, current: { player1Score: 0, player2Score: 0 } }
}

/** The reverse of splitDraft. */
export const joinDraft = (games: GameScore[], current: GameScore): GameScore[] =>
    isStarted(current) ? [...games, current] : games

// A score being entered is kept on the phone, so leaving the page doesn't lose it
const draftKey = (matchId: number): string => `scoring-draft-${matchId}`

export const loadScoreDraft = (matchId: number): GameScore[] => {
    try {
        const raw = localStorage.getItem(draftKey(matchId))
        const parsed: unknown = raw ? JSON.parse(raw) : []

        return Array.isArray(parsed) ? parsed : []
    } catch {
        return []
    }
}

export const saveScoreDraft = (matchId: number, games: GameScore[]): void => {
    localStorage.setItem(draftKey(matchId), JSON.stringify(games))
}

export const clearScoreDraft = (matchId: number): void => {
    localStorage.removeItem(draftKey(matchId))
    localStorage.removeItem(firstBreakKey(matchId))
}

// Who won the lag is kept with it. It isn't part of the score, so it's never sent.
const firstBreakKey = (matchId: number): string => `scoring-break-${matchId}`

/** Which player breaks first, or null if nobody has said. */
export const loadFirstBreak = (matchId: number): 1 | 2 | null => {
    const saved = Number(localStorage.getItem(firstBreakKey(matchId)))

    return saved === 1 || saved === 2 ? saved : null
}

export const saveFirstBreak = (matchId: number, player: 1 | 2): void => {
    localStorage.setItem(firstBreakKey(matchId), String(player))
}

/** Which player breaks a game, counting from 0. They take turns, whoever wins. */
export const gameBreaker = (firstBreak: 1 | 2 | null, gameIndex: number): 1 | 2 | null => {
    if (firstBreak === null || gameIndex % 2 === 0) {
        return firstBreak
    }

    return firstBreak === 1 ? 2 : 1
}
