import {
    clearScoreDraft,
    gameBreaker,
    loadFirstBreak,
    saveFirstBreak,
    describeGame,
    gameInputsToScores,
    gameWinner,
    hoursUntilAdminNotified,
    joinDraft,
    loadScoreDraft,
    saveScoreDraft,
    scoresToGameInputs,
    splitDraft,
    tallyGames,
} from '~/lib'

// Weights 9:7, so player 1 needs 9 balls to win a game and player 2 needs 7
const P1 = 9
const P2 = 7

describe('gameWinner', () => {
    it('is the player who reached their weight', () => {
        expect(gameWinner({ player1Score: 9, player2Score: 3 }, P1, P2)).toBe(1)
        expect(gameWinner({ player1Score: 4, player2Score: 7 }, P1, P2)).toBe(2)
    })

    it('counts balls owed from fouls', () => {
        expect(gameWinner({ player1Score: -2, player2Score: 7 }, P1, P2)).toBe(2)
    })

    it('is nobody while the game is still going', () => {
        expect(gameWinner({ player1Score: 0, player2Score: 0 }, P1, P2)).toBeNull()
        expect(gameWinner({ player1Score: 8, player2Score: 6 }, P1, P2)).toBeNull()
    })

    it("is nobody when both players are at their weight, since that can't happen", () => {
        expect(gameWinner({ player1Score: 9, player2Score: 7 }, P1, P2)).toBeNull()
    })
})

describe('tallyGames', () => {
    const p1Wins = { player1Score: 9, player2Score: 2 }
    const p2Wins = { player1Score: 5, player2Score: 7 }
    const unfinished = { player1Score: 3, player2Score: 3 }

    it('can be submitted once a player wins the race', () => {
        expect(tallyGames([p1Wins, p2Wins, p1Wins, p1Wins], P1, P2, 3)).toEqual({
            p1Wins: 3,
            p2Wins: 1,
            complete: true,
        })
    })

    it("can't be submitted before anyone reaches the race", () => {
        expect(tallyGames([p1Wins, p2Wins], P1, P2, 3).complete).toBe(false)
    })

    it("can't be submitted with an unfinished game, even after the race is won", () => {
        const tally = tallyGames([p1Wins, p1Wins, p1Wins, unfinished], P1, P2, 3)

        expect(tally.p1Wins).toBe(3)
        expect(tally.complete).toBe(false)
    })

    it("can't be submitted with games past the end of the race", () => {
        expect(tallyGames([p1Wins, p1Wins, p1Wins, p1Wins], P1, P2, 3).complete).toBe(false)
    })

    it("can't be submitted with no games", () => {
        expect(tallyGames([], P1, P2, 3)).toEqual({ p1Wins: 0, p2Wins: 0, complete: false })
    })
})

describe('converting scores for the API', () => {
    const games = [
        { player1Score: 9, player2Score: 2 },
        { player1Score: 5, player2Score: 7 },
        { player1Score: 9, player2Score: -1 },
    ]
    const inputs = [
        { winner_id: 10, loser_id: 20, balls_remaining: 5 },
        { winner_id: 20, loser_id: 10, balls_remaining: 4 },
        { winner_id: 10, loser_id: 20, balls_remaining: 8 },
    ]

    it('sends the winner and how many balls the loser still needed', () => {
        expect(scoresToGameInputs(games, 10, 20, P1, P2)).toEqual(inputs)
    })

    it('sends a loser who owes more than three balls as owing three', () => {
        const fouls = [
            { player1Score: 9, player2Score: -15 },
            { player1Score: -4, player2Score: 7 },
            { player1Score: 9, player2Score: -3 },
        ]

        expect(
            scoresToGameInputs(fouls, 10, 20, P1, P2).map((g) => g.balls_remaining),
        ).toEqual([10, 12, 10])
    })

    it('turns a submitted score back into games to edit', () => {
        expect(gameInputsToScores(inputs, 10, P1, P2)).toEqual(games)
    })
})

describe('hoursUntilAdminNotified', () => {
    const since = '2026-12-20T12:00:00'

    it('counts down a day from when the scores stopped matching', () => {
        expect(hoursUntilAdminNotified(since, new Date('2026-12-20T12:00:00Z'))).toBe(24)
        expect(hoursUntilAdminNotified(since, new Date('2026-12-21T11:30:00Z'))).toBe(1)
    })

    it('stops at zero once the admin has been told', () => {
        expect(hoursUntilAdminNotified(since, new Date('2026-12-22T00:00:00Z'))).toBe(0)
    })

    it('is null when the scores match', () => {
        expect(hoursUntilAdminNotified(null)).toBeNull()
        expect(hoursUntilAdminNotified(undefined)).toBeNull()
    })
})

describe('score drafts', () => {
    beforeEach(() => localStorage.clear())

    it('keeps a score being entered for each match', () => {
        saveScoreDraft(1, [{ player1Score: 4, player2Score: 2 }])
        saveScoreDraft(2, [{ player1Score: 9, player2Score: 0 }])

        expect(loadScoreDraft(1)).toEqual([{ player1Score: 4, player2Score: 2 }])
        expect(loadScoreDraft(2)).toEqual([{ player1Score: 9, player2Score: 0 }])
    })

    it('starts empty, and again once the score is submitted', () => {
        expect(loadScoreDraft(1)).toEqual([])
        saveScoreDraft(1, [{ player1Score: 4, player2Score: 2 }])
        clearScoreDraft(1)
        expect(loadScoreDraft(1)).toEqual([])
    })

    it("ignores a draft it can't read", () => {
        localStorage.setItem('scoring-draft-1', '{not json')
        expect(loadScoreDraft(1)).toEqual([])
        localStorage.setItem('scoring-draft-1', '{"player1Score": 1}')
        expect(loadScoreDraft(1)).toEqual([])
    })
})

describe('who breaks', () => {
    beforeEach(() => localStorage.clear())

    it('takes turns after the first game', () => {
        expect([0, 1, 2, 3, 4].map((game) => gameBreaker(1, game))).toEqual([1, 2, 1, 2, 1])
        expect([0, 1, 2].map((game) => gameBreaker(2, game))).toEqual([2, 1, 2])
        expect(gameBreaker(null, 1)).toBeNull()
    })

    it('is kept for each match until its score is submitted', () => {
        expect(loadFirstBreak(1)).toBeNull()
        saveFirstBreak(1, 2)
        expect(loadFirstBreak(1)).toBe(2)
        expect(loadFirstBreak(2)).toBeNull()
        clearScoreDraft(1)
        expect(loadFirstBreak(1)).toBeNull()
    })
})

describe('describeGame', () => {
    const game = { winner_id: 10, balls_remaining: 4 }

    it("puts the player's own balls first", () => {
        expect(describeGame(game, 10, [9, 7])).toEqual({
            won: true,
            score: '9 to 3',
            text: 'Won 9 to 3',
        })
        expect(describeGame(game, 20, [7, 9])).toEqual({
            won: false,
            score: '3 to 9',
            text: 'Lost 3 to 9',
        })
    })

    it('counts balls owed from fouls', () => {
        expect(describeGame({ ...game, balls_remaining: 9 }, 10, [9, 7]).text).toBe('Won 9 to −2')
    })
})

describe('splitDraft', () => {
    const won = { player1Score: 9, player2Score: 3 }
    const playing = { player1Score: 4, player2Score: 2 }
    const none = { player1Score: 0, player2Score: 0 }

    it('keeps the last game on the board if nobody has won it', () => {
        expect(splitDraft([won, playing], P1, P2)).toEqual({ games: [won], current: playing })
        expect(splitDraft([won, won], P1, P2)).toEqual({ games: [won, won], current: none })
        expect(splitDraft([], P1, P2)).toEqual({ games: [], current: none })
    })

    it('keeps an unfinished game from the middle of an older draft', () => {
        expect(splitDraft([playing, won, none], P1, P2)).toEqual({
            games: [playing, won],
            current: none,
        })
    })

    it('is undone by joinDraft', () => {
        expect(joinDraft([won], playing)).toEqual([won, playing])
        expect(joinDraft([won], none)).toEqual([won])
    })
})
