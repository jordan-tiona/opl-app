import { Box, Card, CircularProgress, Typography } from '@mui/material'

import { CheckIcon } from '~/components/icons'

/** One part of the dashboard, with its heading. */
export const Panel: React.FC<
    React.PropsWithChildren<{ id?: string; title: string; subtitle?: string }>
> = ({ id, title, subtitle, children }) => (
    <Card
        component="section"
        id={id}
        sx={{ px: { xs: 2, md: 2.75 }, py: { xs: 2.25, md: 2.75 }, borderRadius: 5.5 }}
    >
        <Typography component="h2" variant="h5">
            {title}
        </Typography>
        {subtitle && (
            <Typography color="text.secondary" sx={{ mt: 0.5 }}>
                {subtitle}
            </Typography>
        )}
        {children}
    </Card>
)

/** In place of a list that's empty, or hasn't loaded. */
export const PanelEmpty: React.FC<{ loading: boolean; children: string }> = ({
    loading,
    children,
}) =>
    loading ? (
        <CircularProgress size={24} sx={{ display: 'block', mt: 2 }} />
    ) : (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 1.5, color: 'success.main' }}>
            <CheckIcon />
            <Typography fontWeight={600}>{children}</Typography>
        </Box>
    )
