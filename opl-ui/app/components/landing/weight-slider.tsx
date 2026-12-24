import { Box, Slider, Typography } from '@mui/material'
import { useState } from 'react'

import { weightForGap } from '~/lib'

const Half: React.FC<{ who: string; balls: number; color: 'primary' | 'info' }> = ({
    who,
    balls,
    color,
}) => (
    <Box
        sx={{
            px: { xs: 2, md: 3.5 },
            pt: { xs: 2.25, md: 3.25 },
            pb: { xs: 2.5, md: 3.25 },
            bgcolor: `${color}.main`,
            color: `${color}.contrastText`,
        }}
    >
        <Typography component="p" sx={{ fontSize: '1.4rem', lineHeight: 1 }} variant="h5">
            {who}
        </Typography>
        <Typography
            component="p"
            sx={{
                mt: 1.5,
                mb: 1.25,
                ml: '-4px',
                fontSize: { xs: 'clamp(9rem, 46vw, 14rem)', md: '13rem' },
                fontVariantNumeric: 'tabular-nums',
                letterSpacing: '-0.03em',
                lineHeight: 0.82,
            }}
            variant="h1"
        >
            {balls}
        </Typography>
        <Typography fontWeight={600}>balls to win</Typography>
    </Box>
)

/** Shows what each player needs for any rating gap, in the scoring screen's colors. */
export const WeightSlider: React.FC = () => {
    const [gap, setGap] = useState(120)
    const { higher, lower } = weightForGap(gap)

    return (
        <Box sx={{ overflow: 'hidden', borderRadius: { md: '26px' } }}>
            {/* The slider's value says the same to a screen reader */}
            <Box aria-hidden sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
                <Half balls={higher} color="primary" who="Higher rated" />
                <Half balls={lower} color="info" who="Lower rated" />
            </Box>
            <Box sx={{ px: { xs: 2, md: 3.5 }, pt: 2.25, pb: 2.75, bgcolor: 'background.paper' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1.5 }}>
                    <Typography fontWeight={600} id="rating-gap">
                        Slide to change the rating gap
                    </Typography>
                    <Typography noWrap fontWeight={700} sx={{ flexShrink: 0 }}>
                        {gap > 400 ? 'Over 400' : gap} points
                    </Typography>
                </Box>
                {/* Room for the thumb at both ends */}
                <Box sx={{ px: 1.5 }}>
                    <Slider
                        aria-labelledby="rating-gap"
                        getAriaValueText={(value) => {
                            const weight = weightForGap(value)

                            return `${value > 400 ? 'over 400' : value} points apart: higher rated needs ${weight.higher} balls, lower rated needs ${weight.lower}`
                        }}
                        max={450}
                        min={0}
                        step={10}
                        sx={{
                            display: 'block',
                            py: '22px',
                            color: 'text.primary',
                            '& .MuiSlider-thumb': { width: 26, height: 26 },
                        }}
                        value={gap}
                        onChange={(_, value) => setGap(value)}
                    />
                </Box>
                <Box
                    aria-hidden
                    sx={{ display: 'flex', justifyContent: 'space-between', color: 'text.secondary' }}
                >
                    <Typography variant="body2">Even</Typography>
                    <Typography variant="body2">Over 400</Typography>
                </Box>
            </Box>
        </Box>
    )
}
