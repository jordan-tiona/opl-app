const digitsIn = (text: string): string => text.replace(/\D/g, '')

/**
 * The digits of a US number, without the country code, or null if it's something else: a number
 * from abroad, or one with an extension or a note.
 */
const usDigits = (text: string): string | null => {
    if (/[^\d\s().+-]/.test(text) || /^\s*\+(?!1)/.test(text)) {
        return null
    }

    const digits = digitsIn(text)

    // No area code starts with 1
    if (digits.startsWith('1')) {
        return digits.length === 11 ? digits.slice(1) : null
    }

    return digits.length > 10 ? null : digits
}

/** e.g. "(719) 555-0100". Anything that isn't a whole US number stays as it is. */
export const formatPhone = (phone: string): string => {
    const digits = usDigits(phone)

    return digits?.length === 10
        ? `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
        : phone
}

/** The same for a number that's still being typed, e.g. "(719) 55" */
export const formatPartialPhone = (phone: string): string => {
    const digits = usDigits(phone)

    if (digits === null) {
        return phone
    }

    if (digits.length === 0) {
        return ''
    }

    if (digits.length < 4) {
        return `(${digits}`
    }

    const start = `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}`

    return digits.length < 7 ? start : `${start}-${digits.slice(6)}`
}

/**
 * Formats a phone number field as it's typed in, and returns the new value. For onChange.
 *
 * It changes the field itself so that the cursor stays after the same digit. If React changed it,
 * the cursor would jump to the end when a digit in the middle is edited.
 */
export const formatPhoneInput = ({
    target: input,
    nativeEvent,
}: Pick<
    React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    'target' | 'nativeEvent'
>): string => {
    const typed = input.value
    const cursor = input.selectionStart ?? typed.length
    const formatted = formatPartialPhone(typed)

    if (formatted === typed) {
        return typed
    }

    input.value = formatted

    if (cursor < typed.length) {
        let left = digitsIn(typed.slice(0, cursor)).length
        let position = 0

        while (left > 0 && position < formatted.length) {
            if (/\d/.test(formatted[position])) {
                left--
            }

            position++
        }

        // Delete can't remove a bracket, space or dash, because it's put back. Moving past it lets
        // the next press delete a digit.
        if ((nativeEvent as InputEvent).inputType?.endsWith('Forward')) {
            while (position < formatted.length && !/\d/.test(formatted[position])) {
                position++
            }
        }

        input.setSelectionRange(position, position)
    }

    return formatted
}
