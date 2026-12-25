import { ButtonBase } from '@mui/material'
import { styled } from '@mui/material/styles'

/** What's waiting on the admin. Only on a phone, where it takes scrolling to get to. */
export const WaitingNav = styled('nav')(({ theme }) => ({
    display: 'grid',
    // Three when there's a no-show
    gridAutoColumns: 'minmax(0, 1fr)',
    gridAutoFlow: 'column',
    gap: theme.spacing(1),
    marginBottom: theme.spacing(2.5),
    [theme.breakpoints.up('md')]: { display: 'none' },
}))

export const WaitingCard = styled(ButtonBase)(({ theme }) => ({
    flexDirection: 'column',
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    padding: theme.spacing(1.5, 1.75),
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 18,
    backgroundColor: theme.palette.background.paper,
})) as typeof ButtonBase

export const WaitingCount = styled('span')(({ theme }) => ({
    ...theme.typography.h1,
    fontSize: '3.4rem',
    lineHeight: 0.95,
}))

export const WaitingLabel = styled('span')(({ theme }) => ({
    ...theme.typography.body1,
    color: theme.palette.text.secondary,
    fontWeight: 600,
}))

export const Panels = styled('div')(({ theme }) => ({
    display: 'grid',
    gridTemplateAreas: '"scores" "payments" "leaders" "totals"',
    gridTemplateColumns: 'minmax(0, 1fr)',
    alignItems: 'start',
    gap: theme.spacing(2.5),
    [theme.breakpoints.up('lg')]: {
        gridTemplateAreas: '"scores payments" "scores totals" "leaders leaders"',
        gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 1fr)',
        // The totals stay right under the payments, however long the scores are
        gridTemplateRows: 'auto 1fr auto',
    },
}))

/** The no-shows are above the scores */
export const ScoresArea = styled('div')(({ theme }) => ({
    gridArea: 'scores',
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    gap: theme.spacing(2.5),
}))
export const PaymentsArea = styled('div')({ gridArea: 'payments' })
export const TotalsArea = styled('div')({ gridArea: 'totals' })

/** Each division's leaders, as many next to each other as fit */
export const LeadersArea = styled('div')(({ theme }) => ({
    gridArea: 'leaders',
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
    alignItems: 'start',
    gap: theme.spacing(2.5),
}))
