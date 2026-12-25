import { Collapse } from '@mui/material'
import { useId, useState } from 'react'

import { CardList, ExpandArrow } from '~/components/common'

import {
    BelowRow,
    MatchCard,
    MatchDetail,
    MatchText,
    MatchTitle,
    More,
    Row,
    RowButton,
    Week,
} from './match-row.styles'

interface MatchRowProps {
    /** "Week 5", or the date it starts */
    week: string
    title: string
    detail: string
    /** Outlines this week's match */
    current?: boolean
    /** At the right, like the weight or the result */
    end?: React.ReactNode
    /** Below the row: where the match stands, and its buttons */
    children?: React.ReactNode
    /** Shown when the row is tapped */
    more?: React.ReactNode
}

/** One match in a list. */
export const MatchRow: React.FC<MatchRowProps> = ({
    week,
    title,
    detail,
    current = false,
    end,
    children,
    more,
}) => {
    const [open, setOpen] = useState(false)
    const moreId = useId()
    const row = (
        <>
            <Week>{week}</Week>
            <MatchText>
                <MatchTitle>{title}</MatchTitle>
                <MatchDetail>{detail}</MatchDetail>
            </MatchText>
            {end}
            {more && <ExpandArrow fontSize="small" open={open} sx={{ color: 'text.secondary' }} />}
        </>
    )

    return (
        <MatchCard current={current}>
            {more ? (
                <RowButton
                    aria-controls={open ? moreId : undefined}
                    aria-expanded={open}
                    onClick={() => setOpen(!open)}
                >
                    {row}
                </RowButton>
            ) : (
                <Row>{row}</Row>
            )}
            {children && <BelowRow>{children}</BelowRow>}
            {more && (
                <Collapse unmountOnExit id={moreId} in={open}>
                    <More>{more}</More>
                </Collapse>
            )}
        </MatchCard>
    )
}

/** Holds the rows. */
export const MatchRows: React.FC<React.PropsWithChildren> = ({ children }) => (
    <CardList>
        {children}
    </CardList>
)
