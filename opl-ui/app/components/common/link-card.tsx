import { Box, Card, Link, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router'

import { backTo } from '~/lib'

/** One item in a grid of cards. All of it opens the item's page. */
export const LinkCard: React.FC<
    React.PropsWithChildren<{
        title: string
        to: string
        /** What the back button on that page says */
        backLabel: string
        /** Next to the title */
        chip?: React.ReactNode
    }>
> = ({ title, to, backLabel, chip, children }) => (
    <Card
        sx={{
            position: 'relative',
            p: { xs: 2, md: 2.75 },
            borderRadius: 5.5,
            '&:hover': { bgcolor: 'background.raised' },
        }}
    >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1.5, mb: 1 }}>
            <Typography component="h2" sx={{ minWidth: 0, overflowWrap: 'anywhere' }} variant="h5">
                <Link
                    {...backTo(backLabel)}
                    color="inherit"
                    component={RouterLink}
                    sx={{ '&::after': { content: '""', position: 'absolute', inset: 0 } }}
                    to={to}
                    underline="none"
                >
                    {title}
                </Link>
            </Typography>
            {chip}
        </Box>
        {children}
    </Card>
)
