import { Alert, Box, Button, CircularProgress, Typography } from '@mui/material'
import { useState } from 'react'

import { CardGrid, PageHeader, WidePage } from '~/components/common'
import { AddDivisionDialog, DivisionCard } from '~/components/divisions'
import { AddIcon } from '~/components/icons'
import { useDivisions } from '~/lib/react-query'

export const DivisionsPage: React.FC = () => {
    const { data: divisions, error } = useDivisions()
    const [adding, setAdding] = useState(false)

    if (error) {
        return <Alert severity="error">Failed to load divisions: {error.message}</Alert>
    }

    return (
        <WidePage>
            <PageHeader>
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
            </PageHeader>

            {!divisions ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                    <CircularProgress />
                </Box>
            ) : divisions.length === 0 ? (
                <Typography color="text.secondary">
                    No divisions. Create one to get started.
                </Typography>
            ) : (
                <CardGrid>
                    {divisions.map((division) => (
                        <DivisionCard division={division} key={division.division_id} />
                    ))}
                </CardGrid>
            )}

            {adding && <AddDivisionDialog onClose={() => setAdding(false)} />}
        </WidePage>
    )
}

export default DivisionsPage
