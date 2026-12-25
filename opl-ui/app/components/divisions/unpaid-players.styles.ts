import { styled } from '@mui/material/styles'

export const Unpaid = styled('fieldset')(({ theme }) => ({
    minWidth: 0,
    margin: 0,
    padding: theme.spacing(0.5, 2, 1.5),
    border: `1px solid ${theme.palette.warning.main}`,
    borderRadius: 16,
    // Apart from the last name that shows
    '& > button': { marginTop: theme.spacing(1) },
}))

export const Heading = styled('legend')(({ theme }) => ({
    padding: theme.spacing(0, 0.75),
    fontWeight: 700,
}))

/** Scrolls by itself when nobody has paid yet, so the schedule stays in view */
export const Names = styled('div')({
    display: 'flex',
    flexDirection: 'column',
    maxHeight: '22dvh',
    overflowY: 'auto',
})
