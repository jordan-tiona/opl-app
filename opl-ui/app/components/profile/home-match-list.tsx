import { Box, Button, Link, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router'

import { ChatIcon, CheckIcon, ChevronRightIcon } from '~/components/icons'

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
    <Box component="section">
        <Box
            sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                minHeight: 44,
                mb: 0.5,
            }}
        >
            <Typography component="h2" variant="h6">
                {title}
            </Typography>
            {rows.length > 0 && (
                <Link
                    aria-label={all.label}
                    color="text.primary"
                    component={RouterLink}
                    sx={{ display: 'inline-flex', alignItems: 'center', py: 1.25, fontWeight: 700 }}
                    to={all.path}
                    underline="hover"
                >
                    See All
                    <ChevronRightIcon fontSize="small" />
                </Link>
            )}
        </Box>
        {rows.length === 0 && <Typography color="text.secondary">{empty}</Typography>}
        <MatchRows>
            {rows.map(({ id, done, onMessage, ...row }) => (
                <MatchRow
                    {...row}
                    end={
                        done ? (
                            <Typography
                                color="success.main"
                                component="span"
                                sx={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 0.5,
                                    pr: 0.5,
                                }}
                                variant="body2"
                            >
                                <CheckIcon sx={{ fontSize: 18 }} />
                                Done
                            </Typography>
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
    </Box>
)
