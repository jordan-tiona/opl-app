import { Card, TableCell } from '@mui/material'
import { styled } from '@mui/material/styles'

import { ExpandMoreIcon } from '~/components/icons'

/** An admin's page, as wide as it's still easy to read */
export const WidePage = styled('div')({ maxWidth: 1360 })

/** A title, with what can be done at the right */
export const PageHeader = styled('div')(({ theme }) => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(2),
    marginBottom: theme.spacing(2.5),
}))

/** Buttons next to each other, tall enough for a thumb */
export const Actions = styled('div')(({ theme }) => ({
    display: 'flex',
    flexWrap: 'wrap',
    gap: theme.spacing(1),
    '& > *': { minHeight: 44 },
}))

/** One part of a page */
export const SectionCard = styled(Card)(({ theme }) => ({
    padding: theme.spacing(2),
    borderRadius: 22,
    [theme.breakpoints.up('md')]: { padding: theme.spacing(2.75) },
})) as typeof Card

/** The settings of a thing next to what's in it, or above it on smaller screens */
export const DetailGrid = styled('div')(({ theme }) => ({
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    alignItems: 'start',
    gap: theme.spacing(2.5),
    [theme.breakpoints.up('lg')]: { gridTemplateColumns: 'minmax(0, 5fr) minmax(0, 7fr)' },
}))

/** Cards, as many next to each other as fit */
export const CardGrid = styled('div')(({ theme }) => ({
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))',
    gap: theme.spacing(2),
}))

/** A list of cards, without bullets */
export const CardList = styled('ul')(({ theme }) => ({
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1),
    margin: 0,
    padding: 0,
    listStyle: 'none',
}))

/** Left out on a phone, where there's no room for it */
export const WideCell = styled(TableCell)(({ theme }) => ({
    [theme.breakpoints.down('md')]: { display: 'none' },
}))

/** The arrow on something that opens. It points up while it's open. */
export const ExpandArrow = styled(ExpandMoreIcon, {
    shouldForwardProp: (prop) => prop !== 'open',
})<{ open: boolean }>(({ open }) => ({
    transform: open ? 'rotate(180deg)' : undefined,
    transition: 'transform 0.2s',
}))
