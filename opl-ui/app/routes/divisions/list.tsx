import { Alert, Box, Button, CircularProgress, Typography } from '@mui/material'
import { useState } from 'react'

import { AddDivisionDialog, DivisionCard } from '~/components/divisions'
import { AddIcon } from '~/components/icons'
import { useDivisions } from '~/lib/react-query'

/** As many next to each other as fit */
const gridSx = {
    display: 'grid',
    gap: 2,
    gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))',
} as const

export const DivisionsPage: React.FC = () => {
    const { data: divisions, error } = useDivisions()
    const [adding, setAdding] = useState(false)

    if (error) {
        return <Alert severity="error">Failed to load divisions: {error.message}</Alert>
    }

    return (
        <Box sx={{ maxWidth: 1360 }}>
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 2,
                    mb: 2.5,
                }}
            >
                <Typography component="h1" variant="h4">
                    Divisions
                </Typography>
                <Button
                    startIcon={<AddIcon />}
                    sx={{ minHeight: 44 }}
                    variant="contained"
                    onClick={() => setAdding(true)}
                >
                    New Division
                </Button>
            </Box>

            {!divisions ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                    <CircularProgress />
                </Box>
            ) : divisions.length === 0 ? (
                <Typography color="text.secondary">
                    No divisions. Create one to get started.
                </Typography>
            ) : (
                <Box sx={gridSx}>
                    {divisions.map((division) => (
                        <DivisionCard division={division} key={division.division_id} />
                    ))}
                </Box>
            )}

            {adding && <AddDivisionDialog onClose={() => setAdding(false)} />}
        </Box>
    )
}

export default DivisionsPage
