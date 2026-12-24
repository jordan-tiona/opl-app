interface Weight {
    /** The biggest rating gap it covers */
    upTo: number
    /** Balls the higher rated player needs to win a game */
    higher: number
    /** Balls the lower rated player needs */
    lower: number
}

/** For showing how weights work. The API sets each match's own, in get_match_weight. */
export const WEIGHTS: Weight[] = [
    { upTo: 50, higher: 8, lower: 8 },
    { upTo: 100, higher: 8, lower: 7 },
    { upTo: 150, higher: 9, lower: 7 },
    { upTo: 200, higher: 9, lower: 6 },
    { upTo: 250, higher: 10, lower: 6 },
    { upTo: 300, higher: 10, lower: 5 },
    { upTo: 350, higher: 11, lower: 5 },
    { upTo: 400, higher: 11, lower: 4 },
    { upTo: Infinity, higher: 12, lower: 4 },
]

export const weightForGap = (gap: number): Weight => WEIGHTS.find(({ upTo }) => gap <= upTo)!
