// The web addresses to make clickable. services/plain_text.py in the API has the same rule.
// The second group is what comes before an address. A lookbehind would be simpler, but one
// anywhere in the app stops it from loading on older iPhones.
const LINK =
    /((?:https?:\/\/|www\.)\S+)|(^|[^@\w.-])([\w-]+(?:\.[\w-]+)*\.(?:(?:com|net|org)\b(?:\/\S*)?|[a-z]{2,}\/\S+))/gi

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
        const link = (match[1] ?? match[3]).replace(/[.,!?;:)'"]+$/, '')
        const url = parseLink(link)

        if (url) {
            parts.push({ text: text.slice(end, start) }, { text: link, url })
            end = start + link.length
        }
    }

    return [...parts, { text: text.slice(end) }].filter((part) => part.text)
}
