import { Box, useMediaQuery, useTheme } from '@mui/material'
import { useEffect, useRef } from 'react'

import { CUE_BALL, OTHER_BALLS, SUNK_BALL } from './break-shot'

const BALLS = [...OTHER_BALLS, SUNK_BALL, CUE_BALL]

/** The foot end of a table, as the breaker sees it. The rack is broken once, when the page opens. */
export const HeroTable: React.FC = () => {
    const { palette } = useTheme()
    const ballsRef = useRef<SVGGElement>(null)
    const stayStill = useMediaQuery('(prefers-reduced-motion: reduce)', { noSsr: true })

    useEffect(() => {
        if (stayStill || !ballsRef.current) {
            return
        }

        const animations = [...ballsRef.current.children].map((ball, i) => {
            const [[, startX, startY]] = BALLS[i]

            return ball.animate(
                BALLS[i].map(([offset, x, y]) => ({
                    offset,
                    transform: `translate(${x - startX}px, ${y - startY}px)`,
                })),
                { delay: 500, duration: 3000, easing: 'cubic-bezier(.33, 1, .68, 1)', fill: 'forwards' },
            )
        })

        return () => animations.forEach((animation) => animation.cancel())
    }, [stayStill])

    const ballColor = (path: (typeof BALLS)[number]) => {
        if (path === SUNK_BALL) {
            return palette.primary.main
        }

        return path === CUE_BALL ? '#fff' : '#c3ccde'
    }

    return (
        <Box
            aria-label="The foot end of a pool table, with the balls racked for the break"
            component="svg"
            role="img"
            sx={{
                display: 'block',
                width: '100%',
                maxWidth: { xs: 520, md: 'none' },
                mx: 'auto',
                mask: 'linear-gradient(#000 55%, transparent 97%)',
            }}
            viewBox="0 0 520 470"
        >
            <rect fill="#1b2440" height="560" rx="40" width="492" x="14" y="14" />
            <rect fill="#0f1730" height="540" rx="10" width="420" x="50" y="50" />
            <g fill={palette.secondary.dark}>
                {[155, 260, 365].map((x) => (
                    <circle cx={x} cy="32" key={x} r="4" />
                ))}
                {[160, 265, 370].flatMap((y) =>
                    [32, 488].map((x) => <circle cx={x} cy={y} key={`${x}-${y}`} r="4" />),
                )}
            </g>
            <g fill={palette.background.default} strokeWidth="10">
                <circle cx="54" cy="54" r="41" stroke={palette.primary.main} />
                <circle cx="466" cy="54" r="41" stroke={palette.info.main} />
            </g>
            <g ref={ballsRef}>
                {BALLS.map((path) => {
                    const [[, x, y]] = path

                    return <circle cx={x} cy={y} fill={ballColor(path)} key={`${x}-${y}`} r="16" />
                })}
            </g>
        </Box>
    )
}
