import { Box, Button, Link, Stack, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router'

import { ChatIcon, CheckIcon, ChevronRightIcon } from '~/components/icons'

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
        <Stack component="ul" spacing={1} sx={{ m: 0, p: 0, listStyle: 'none' }}>
            {rows.map(({ id, week, title: name, detail, done, onMessage }) => (
                <Box
                    component="li"
                    key={id}
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.5,
                        minHeight: 68,
                        py: 1,
                        pl: 1.75,
                        pr: 1.25,
                        border: 1,
                        borderColor: 'divider',
                        borderRadius: 4,
                        bgcolor: 'background.paper',
                    }}
                >
                    <Typography
                        color="text.secondary"
                        component="span"
                        sx={{ minWidth: 56, fontSize: '1.05rem', textTransform: 'none' }}
                        variant="h5"
                    >
                        {week}
                    </Typography>
                    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                        <Typography fontWeight={700} sx={{ overflowWrap: 'anywhere' }}>
                            {name}
                        </Typography>
                        <Typography color="text.secondary" variant="body2">
                            {detail}
                        </Typography>
                    </Box>
                    {done && (
                        <Typography
                            color="success.main"
                            sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, pr: 0.5 }}
                            variant="body2"
                        >
                            <CheckIcon sx={{ fontSize: 18 }} />
                            Done
                        </Typography>
                    )}
                    {onMessage && (
                        <Button
                            aria-label={`Message ${name}`}
                            startIcon={<ChatIcon />}
                            sx={{ flexShrink: 0, minHeight: 44 }}
                            variant="outlined"
                            onClick={onMessage}
                        >
                            Message
                        </Button>
                    )}
                </Box>
            ))}
        </Stack>
    </Box>
)
