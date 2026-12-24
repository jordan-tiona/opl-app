import { Card, Stack, Typography } from '@mui/material'

import { WeightBoard } from '~/components/common'
import { weightForGap } from '~/lib'

const MINE = 640
const THEIRS = 520

/** A made-up match, shown like the card on a player's home page, to explain the weight. */
export const ExampleMatch: React.FC = () => {
    const gap = MINE - THEIRS
    const { higher, lower } = weightForGap(gap)

    return (
        <Card component="figure" sx={{ m: 0, p: { xs: 2.25, sm: 3 }, borderRadius: 6.5 }}>
            <Stack spacing={1.5}>
                <div>
                    <Typography color="text.secondary" fontWeight={600} variant="body2">
                        Example match
                    </Typography>
                    <Typography component="p" sx={{ mt: 0.5 }} variant="h3">
                        vs Alex Rivera
                    </Typography>
                </div>
                <WeightBoard
                    opponent="Alex"
                    ratings={[MINE, THEIRS]}
                    unit="balls to win"
                    values={[higher, lower]}
                />
                <Typography component="figcaption">
                    You're rated {gap} points higher, so you need {higher} balls to win a game and Alex
                    needs {lower}.
                </Typography>
            </Stack>
        </Card>
    )
}
