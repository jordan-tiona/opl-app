// The web addresses to make clickable. services/plain_text.py in the API has the same rule.
// Without https://, one needs www., a common ending or a path. Accents can be separate characters.
// The second group is what comes before an address. A lookbehind would be simpler, but one
// anywhere in the app stops it from loading on older iPhones.
const LINK =
    /(https?:\/\/\S+)|(^|[^@.\p{L}\p{N}_\p{M}-])(www\.[\p{L}\p{N}]\S*|[\p{L}\p{N}_\p{M}-]+(?:\.[\p{L}\p{N}_\p{M}-]+)*\.(?:(?:com|net|org)(?![@\p{L}\p{N}_\p{M}-]|\.[\p{L}\p{N}])(?::\d+)?(?:[/?#]\S*)?|[a-z]{2,}(?::\d+)?\/\S+))/giu
// What ends the sentence around an address, with curly quotes and the ellipsis character
const AFTER_LINK = '.,!?;:\'"<>\u2018\u2019\u201c\u201d\u2026'

const count = (text: string, char: string): number => text.split(char).length - 1

/** The address without the punctuation after it. A bracket stays if it was opened inside. */
const trimLink = (text: string): string => {
    let link = text

    while (
        AFTER_LINK.includes(link.slice(-1)) ||
        ['()', '[]'].some(
            ([open, close]) => link.endsWith(close) && count(link, close) > count(link, open),
        )
    ) {
        link = link.slice(0, -1)
    }

    return link
}

export interface TextPart {
    text: string
    /** Where it goes, if it's a link */
    url?: URL
}

const parseLink = (text: string): URL | undefined => {
    try {
        return new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`)
    } catch {
        return undefined
    }
}

/** Text cut up into plain parts and the web addresses in it. */
export const splitLinks = (text: string): TextPart[] => {
    const parts: TextPart[] = []
    let end = 0

    for (const match of text.matchAll(LINK)) {
        const start = match.index + (match[2]?.length ?? 0)
        const link = trimLink(match[1] ?? match[3])
        const url = parseLink(link)

        if (url) {
            parts.push({ text: text.slice(end, start) }, { text: link, url })
            end = start + link.length
        }
    }

    return [...parts, { text: text.slice(end) }].filter((part) => part.text)
}
