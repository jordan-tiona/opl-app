import { Box, Typography } from '@mui/material'

interface HalfProps {
    name: string
    value: number
    unit: string
    color: 'primary.main' | 'info.main'
}

const Half: React.FC<HalfProps> = ({ name, value, unit, color }) => (
    <Box
        sx={{
            position: 'relative',
            minWidth: 0,
            p: 1.5,
            pl: 2.5,
            borderRadius: 4,
            bgcolor: 'background.raised',
            '&::before': {
                content: '""',
                position: 'absolute',
                left: 0,
                top: 12,
                bottom: 12,
                width: 5,
                borderRadius: '0 4px 4px 0',
                bgcolor: color,
            },
        }}
    >
        <Typography
            noWrap
            color={color}
            component="p"
            sx={{ fontSize: { xs: 'clamp(1rem, 5.2vw, 1.25rem)', sm: '1.25rem' } }}
            variant="h5"
        >
            {name}
        </Typography>
        <Typography
            color={color}
            component="p"
            sx={{ fontSize: '4.4rem', lineHeight: 0.95, fontVariantNumeric: 'tabular-nums' }}
            variant="h1"
        >
            {value}
        </Typography>
        <Typography color="text.secondary" variant="body2">
            {unit}
        </Typography>
    </Box>
)

/** The player's number and their opponent's, side by side: gold and blue, as when scoring. */
export const WeightBoard: React.FC<{
    values: [mine: number, theirs: number]
    opponent: string
    unit: string
}> = ({ values: [mine, theirs], opponent, unit }) => (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
        <Half color="primary.main" name="You" unit={unit} value={mine} />
        <Half color="info.main" name={opponent} unit={unit} value={theirs} />
    </Box>
)
