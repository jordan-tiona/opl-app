import { Box, Link, Stack, Typography } from '@mui/material'

/** A page to read, in a column that's comfortable to. */
export const ReadingPage: React.FC<
    React.PropsWithChildren<{ title: string; intro?: React.ReactNode }>
> = ({ title, intro, children }) => (
    <Box sx={{ width: '100%', maxWidth: 780, mx: 'auto', px: 2, py: { xs: 3, md: 6 } }}>
        <Typography
            component="h1"
            sx={{ mb: 1.5, fontSize: { xs: '2.25rem', md: '3.25rem' } }}
            variant="h3"
        >
            {title}
        </Typography>
        {intro && (
            <Typography color="text.secondary" sx={{ fontSize: { xs: '1.1rem', md: '1.2rem' } }}>
                {intro}
            </Typography>
        )}
        {children}
    </Box>
)

/** Links to a long page's sections */
export const SectionLinks: React.FC<{ sections: { id: string; title: string }[] }> = ({
    sections,
}) => (
    <Box
        aria-label="On this page"
        component="nav"
        sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 3 }}
    >
        {sections.map(({ id, title }) => (
            <Link
                color="inherit"
                href={`#${id}`}
                key={id}
                sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    minHeight: 44,
                    px: 1.75,
                    border: 1,
                    borderColor: 'divider',
                    borderRadius: 3,
                    bgcolor: 'background.paper',
                    fontWeight: 600,
                    '&:hover': { bgcolor: 'background.raised' },
                }}
                underline="none"
            >
                {title}
            </Link>
        ))}
    </Box>
)

export const ReadingSection: React.FC<
    React.PropsWithChildren<{ id: string; title: string }>
> = ({ id, title, children }) => (
    <Box component="section" id={id} sx={{ mt: { xs: 5, md: 6.5 }, scrollMarginTop: 16 }}>
        <Typography component="h2" sx={{ mb: 1.5 }} variant="h4">
            {title}
        </Typography>
        <Stack spacing={2}>{children}</Stack>
    </Box>
)

export const ReadingText: React.FC<React.PropsWithChildren> = ({ children }) => (
    <Typography sx={{ fontSize: '1.05rem', lineHeight: 1.6 }}>{children}</Typography>
)

export const ReadingList: React.FC<{ items: React.ReactNode[] }> = ({ items }) => (
    <Box
        component="ul"
        sx={{ m: 0, pl: 2.5, fontSize: '1.05rem', lineHeight: 1.6, '& li': { mb: 0.75 } }}
    >
        {items.map((item, index) => (
            <li key={index}>{item}</li>
        ))}
    </Box>
)
