import { Button } from '@mui/material'

import { ArrowBackIcon } from '~/components/icons'
import { useBack } from '~/lib'

/** Goes back to the page the user came from, or to `fallback` if they opened this one directly. */
export const BackButton: React.FC<{ fallback: string }> = ({ fallback }) => {
    const back = useBack(fallback)

    return (
        <Button
            startIcon={<ArrowBackIcon />}
            sx={{ minHeight: 44, ml: -1, mb: 0.5 }}
            variant="text"
            onClick={back.go}
        >
            {back.label}
        </Button>
    )
}
