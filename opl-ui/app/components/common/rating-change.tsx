import { Typography, type TypographyProps } from '@mui/material'

/** How much a rating went up or down: "+3" in green, or "−3" in red. */
export const RatingChange: React.FC<{ change: number } & TypographyProps<'span'>> = ({
    change,
    ...props
}) => (
    <Typography
        color={change > 0 ? 'success.main' : change < 0 ? 'error.main' : 'text.secondary'}
        component="span"
        fontWeight={600}
        {...props}
    >
        {change > 0 ? `+${change}` : `${change}`.replace('-', '−')}
    </Typography>
)
