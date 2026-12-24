import { WEIGHTS, weightForGap } from '~/lib/weights'

const weight = (gap: number) => {
    const { higher, lower } = weightForGap(gap)

    return `${higher}-${lower}`
}

describe('weightForGap', () => {
    // The same limits as get_match_weight in opl-api/utils.py
    it.each([
        [0, '8-8'],
        [50, '8-8'],
        [51, '8-7'],
        [100, '8-7'],
        [101, '9-7'],
        [200, '9-6'],
        [250, '10-6'],
        [300, '10-5'],
        [350, '11-5'],
        [400, '11-4'],
        [401, '12-4'],
        [2000, '12-4'],
    ])('a gap of %i plays %s', (gap, expected) => {
        expect(weight(gap)).toBe(expected)
    })

    it('covers every gap in order', () => {
        const limits = WEIGHTS.map(({ upTo }) => upTo)

        expect(limits).toEqual([...limits].sort((a, b) => a - b))
        expect(limits.at(-1)).toBe(Infinity)
    })
})
