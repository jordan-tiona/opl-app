import type { User } from './types'

/** The rules of the game, which every match is played under */
export const BCA_RULES_URL =
    'https://www.billiards.com/blogs/articles/official-bca-one-pocket-rules'

/** When the league rules last changed. Players who agreed before then are asked again. */
export const RULES_UPDATED = '2026-12-25'

/** The league rules, shown on the About page and agreed to the first time a player opens the app. */
export const LEAGUE_RULES: { title: string; text: string }[] = [
    {
        title: 'The league operator has the final say.',
        text: "That covers disputed scores, ratings and weights, scheduling, standings, the tournament, and anything these rules don't cover.",
    },
    {
        title: 'Play it straight.',
        text: 'Cheating, entering false scores, or abusing the app or other players can get you removed from the league.',
    },
    {
        title: "Set up your match in the app's chat, and message your opponent by Wednesday.",
        text: "If they don't answer or don't show up, tell the league admin by the end of the following Monday. If the chat shows you tried, you'll get a bye and your opponent will get a strike. If neither of you tried, the match doesn't count for either of you. If you agreed on a time by text, post it in the chat too.",
    },
    {
        title: 'To join, pay $20 up front.',
        text: "It covers your dues for your final two matches of the session. If you quit or are removed before then, or one of those matches isn't played, what's left goes into the prize pool.",
    },
    {
        title: "Dues aren't refunded.",
        text: "They go into the prize pool, apart from about $50 a session that pays for hosting this app. If you leave or are removed, the dues you've paid stay with the league. A player removed from the league gives up any share of it.",
    },
    {
        title: 'The rules can change.',
        text: 'Changes are announced in the app before they take effect.',
    },
]

/** Whether a signed-in player still has to agree to the current rules. Admins never do. */
export const needsRulesAgreement = (user: User | null): boolean =>
    !!user &&
    !user.is_admin &&
    user.player_id !== null &&
    // An ISO timestamp sorts after the date it falls on
    (!user.rules_accepted_at || user.rules_accepted_at < RULES_UPDATED)
