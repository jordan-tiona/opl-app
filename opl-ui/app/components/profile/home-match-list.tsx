import { Button, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router'

import { ChatIcon, CheckIcon, ChevronRightIcon } from '~/components/icons'

import { Done, ListHeader, SeeAll } from './home-match-list.styles'
import { MatchRow, MatchRows } from './match-row'

export interface HomeMatchRow {
    id: number
    /** "Week 5", or the date it starts */
    week: string
    title: string
    detail: string
    done?: boolean
    onMessage?: () => void
}

/** A few matches in short, with a link to all of them. */
export const HomeMatchList: React.FC<{
    title: string
    rows: HomeMatchRow[]
    empty: string
    /** The page with every match, and what a screen reader calls the link to it */
    all: { path: string; label: string }
}> = ({ title, rows, empty, all }) => (
    <section>
        <ListHeader>
            <Typography component="h2" variant="h6">
                {title}
            </Typography>
            {/* Shown for an empty list too, because it's the only way to all of them */}
            <SeeAll
                aria-label={all.label}
                color="text.primary"
                component={RouterLink}
                to={all.path}
                underline="hover"
            >
                See All
                <ChevronRightIcon fontSize="small" />
            </SeeAll>
        </ListHeader>
        {rows.length === 0 && <Typography color="text.secondary">{empty}</Typography>}
        <MatchRows>
            {rows.map(({ id, done, onMessage, ...row }) => (
                <MatchRow
                    {...row}
                    end={
                        done ? (
                            <Done>
                                <CheckIcon sx={{ fontSize: 18 }} />
                                Done
                            </Done>
                        ) : (
                            onMessage && (
                                <Button
                                    aria-label={`Message ${row.title}`}
                                    startIcon={<ChatIcon />}
                                    sx={{ flexShrink: 0, minHeight: 44 }}
                                    variant="outlined"
                                    onClick={onMessage}
                                >
                                    Message
                                </Button>
                            )
                        )
                    }
                    key={id}
                />
            ))}
        </MatchRows>
    </section>
)
