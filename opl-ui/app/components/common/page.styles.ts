import { styled } from '@mui/material/styles'

import { ExpandMoreIcon } from '~/components/icons'

/** A title, with what can be done at the right */
export const PageHeader = styled('div')(({ theme }) => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(2),
    marginBottom: theme.spacing(2.5),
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

/** The arrow on something that opens. It points up while it's open. */
export const ExpandArrow = styled(ExpandMoreIcon, {
    shouldForwardProp: (prop) => prop !== 'open',
})<{ open: boolean }>(({ open }) => ({
    transform: open ? 'rotate(180deg)' : undefined,
    transition: 'transform 0.2s',
}))
