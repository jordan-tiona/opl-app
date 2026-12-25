import { styled } from '@mui/material/styles'

/** Printers leave out background colors without this */
const printColors = {
    WebkitPrintColorAdjust: 'exact',
    printColorAdjust: 'exact',
} as const

/** One match's page. The colors are its own, because it's printed on paper. */
export const Sheet = styled('div')({
    ...printColors,
    maxWidth: 700,
    margin: '0 auto',
    padding: 20,
    color: '#000',
    fontFamily: 'serif',
    pageBreakAfter: 'always',
    '@media print': { maxWidth: 'none', padding: 0 },
})

export const SheetHeader = styled('div')(({ theme }) => ({
    ...printColors,
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(2),
    marginBottom: theme.spacing(3),
    padding: '12px 16px',
    borderRadius: 4,
    backgroundColor: '#adadad',
}))

export const Logo = styled('img')({ width: 60, height: 60 })

export const SheetTitle = styled('p')(({ theme }) => ({
    ...theme.typography.body1,
    margin: 0,
    fontSize: '1.5rem',
    fontWeight: 'bold',
}))

export const SheetDate = styled('p')(({ theme }) => ({
    ...theme.typography.body1,
    margin: 0,
}))

/** Above a table */
export const Heading = styled('p')(({ theme }) => ({
    ...theme.typography.body1,
    margin: theme.spacing(0, 0, 1),
    fontWeight: 'bold',
}))

export const SheetTable = styled('table')({
    width: '100%',
    marginBottom: 20,
    border: '2px solid #888',
    borderCollapse: 'collapse',
    '& th, & td': {
        padding: '8px 12px',
        border: '1px solid #aaa',
        textAlign: 'center',
    },
    '& th': {
        ...printColors,
        backgroundColor: '#d0d0d0',
        fontWeight: 'bold',
    },
})

/** Room to write a game's score */
export const BlankCell = styled('td')({
    'table &': { height: 40, border: '1px solid #555' },
})

/** One of two players to mark */
export const ChoiceCell = styled('td')({ width: '50%' })

export const Signatures = styled('div')(({ theme }) => ({
    display: 'flex',
    gap: theme.spacing(4),
}))

export const Signature = styled('div')({ flex: 1 })

export const SignatureName = styled('p')(({ theme }) => ({
    ...theme.typography.body1,
    margin: theme.spacing(0, 0, 0.5),
    fontSize: '0.85rem',
}))

export const SignatureLine = styled('div')(({ theme }) => ({
    margin: theme.spacing(4, 0, 0.5),
    borderBottom: '2px solid #888',
}))

export const SignatureLabel = styled('p')(({ theme }) => ({
    ...theme.typography.body1,
    margin: 0,
    color: '#666',
    fontSize: '0.75rem',
}))
