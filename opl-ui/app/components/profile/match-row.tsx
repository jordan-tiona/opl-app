import { Box, ButtonBase, Collapse, Typography } from '@mui/material'
import { useId, useState } from 'react'

import { ExpandMoreIcon } from '~/components/icons'

interface MatchRowProps {
    /** "Week 5", or the date it starts */
    week: string
    title: string
    detail: string
    /** Outlines this week's match */
    current?: boolean
    /** At the right, like the weight or the result */
    end?: React.ReactNode
    /** Below the row: where the match stands, and its buttons */
    children?: React.ReactNode
    /** Shown when the row is tapped */
    more?: React.ReactNode
}

/** One match in a list. */
export const MatchRow: React.FC<MatchRowProps> = ({
    week,
    title,
    detail,
    current = false,
    end,
    children,
    more,
}) => {
    const [open, setOpen] = useState(false)
    const moreId = useId()
    const row = (
        <>
            <Typography
                color="text.secondary"
                component="span"
                sx={{ flexShrink: 0, minWidth: 56, fontSize: '1.05rem', textTransform: 'none' }}
                variant="h5"
            >
                {week}
            </Typography>
            <Box component="span" sx={{ flexGrow: 1, minWidth: 0 }}>
                <Typography
                    component="span"
                    fontWeight={700}
                    sx={{ display: 'block', overflowWrap: 'anywhere' }}
                >
                    {title}
                </Typography>
                <Typography
                    color="text.secondary"
                    component="span"
                    sx={{ display: 'block' }}
                    variant="body2"
                >
                    {detail}
                </Typography>
            </Box>
            {end}
            {more && (
                <ExpandMoreIcon
                    fontSize="small"
                    sx={{
                        flexShrink: 0,
                        color: 'text.secondary',
                        transform: open ? 'rotate(180deg)' : undefined,
                        transition: 'transform 0.2s',
                    }}
                />
            )}
        </>
    )
    const rowSx = {
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        width: '100%',
        minHeight: 68,
        py: 1,
        pl: 1.75,
        pr: 1.25,
        textAlign: 'left',
    } as const

    return (
        <Box
            component="li"
            sx={{
                overflow: 'hidden',
                border: 1,
                borderColor: current ? 'primary.main' : 'divider',
                borderRadius: 4,
                bgcolor: 'background.paper',
            }}
        >
            {more ? (
                <ButtonBase
                    aria-controls={open ? moreId : undefined}
                    aria-expanded={open}
                    sx={{
                        ...rowSx,
                        '&:hover': { bgcolor: 'background.raised' },
                        // The row would cut off an outline around it
                        '&.Mui-focusVisible': { outlineOffset: -3 },
                    }}
                    onClick={() => setOpen(!open)}
                >
                    {row}
                </ButtonBase>
            ) : (
                <Box sx={rowSx}>{row}</Box>
            )}
            {children && <Box sx={{ px: 1.75, pb: 1.75, pt: 0.5 }}>{children}</Box>}
            {more && (
                <Collapse unmountOnExit id={moreId} in={open}>
                    <Box sx={{ px: 1.75, pb: 1.75, pt: 1, borderTop: 1, borderColor: 'divider' }}>
                        {more}
                    </Box>
                </Collapse>
            )}
        </Box>
    )
}

/** Holds the rows. */
export const MatchRows: React.FC<React.PropsWithChildren> = ({ children }) => (
    <Box
        component="ul"
        sx={{ display: 'flex', flexDirection: 'column', gap: 1, m: 0, p: 0, listStyle: 'none' }}
    >
        {children}
    </Box>
)
