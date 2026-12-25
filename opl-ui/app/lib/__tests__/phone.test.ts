import { formatPartialPhone, formatPhone, formatPhoneInput } from '../phone'

describe('formatPhone', () => {
    it.each(['7195550100', '719-555-0100', '719.555.0100', '(719)555-0100', '+1 719 555 0100', '17195550100'])(
        'formats %s',
        (phone) => expect(formatPhone(phone)).toBe('(719) 555-0100'),
    )

    it.each(['', '555-0100', '719-555-0100 ext. 2', '719-555-0100 / 719-555-0101', '+44 20 7946 0958', 'n/a'])(
        'leaves "%s" as it is',
        (phone) => expect(formatPhone(phone)).toBe(phone),
    )
})

describe('formatPartialPhone', () => {
    it.each([
        ['7', '(7'],
        ['(719', '(719'],
        ['(7195', '(719) 5'],
        ['(719) 555', '(719) 555'],
        ['(719) 5550', '(719) 555-0'],
        ['(719) 555-0100', '(719) 555-0100'],
        // One digit too many shows up as a mistake
        ['(719) 555-01001', '(719) 555-01001'],
        // The country code, until the rest is there
        ['1719', '1719'],
        ['+1719555', '+1719555'],
        // Deleting back to the start
        ['(719) ', '(719'],
        ['(', ''],
    ])('turns "%s" into "%s"', (typed, shown) => expect(formatPartialPhone(typed)).toBe(shown))
})

describe('formatPhoneInput', () => {
    const type = (value: string, cursor: number, inputType = 'insertText') => {
        const input = document.createElement('input')

        input.type = 'tel'
        input.value = value
        input.setSelectionRange(cursor, cursor)

        const nativeEvent = new InputEvent('input', { inputType })

        return {
            value: formatPhoneInput({ target: input, nativeEvent }),
            cursor: input.selectionStart,
            shown: input.value,
        }
    }

    it('keeps the cursor after the digit that was typed', () => {
        // A 2 typed after the 5 in "(719) 555-010"
        expect(type('(719) 5255-010', 8)).toEqual({
            value: '(719) 525-5010',
            cursor: 8,
            shown: '(719) 525-5010',
        })
    })

    it('goes back past a bracket that was deleted, so the next one deletes a digit', () => {
        expect(type('(719 555-0100', 4)).toMatchObject({ value: '(719) 555-0100', cursor: 4 })
    })

    // What's left after pressing Delete in front of each one, and where the next digit is
    it.each([
        ['719) 555-0100', 0, 1],
        ['(719 555-0100', 4, 6],
        ['(719)555-0100', 5, 6],
        ['(719) 5550100', 9, 10],
    ])('moves past punctuation that Delete removed: %s', (left, cursor, next) => {
        expect(type(left, cursor, 'deleteContentForward')).toMatchObject({
            value: '(719) 555-0100',
            cursor: next,
        })
    })

    it('stays at the end while typing', () => {
        expect(type('(7195', 5)).toMatchObject({ value: '(719) 5', cursor: 7 })
    })
})
