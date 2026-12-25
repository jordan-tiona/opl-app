/** How far through the shot, from 0 to 1, then where the ball is on the table drawing */
type Point = [progress: number, x: number, y: number]

/*
 * A one-pocket break, worked out with a small physics simulation. The cue ball clips the head ball
 * and comes to rest by the other player's pocket, and the back corner ball goes in the breaker's.
 *
 * Each point is a bump or a cushion, and balls roll straight between them. The slowing down comes
 * from easing the whole shot, which has to be the same for every ball or they'd miss each other.
 */
export const CUE_BALL: Point[] = [
    [0, 350, 600],
    [0.418, 291, 249],
    [0.436, 294, 237],
    [0.773, 454, 133],
    [0.992, 379, 66],
    [1, 377, 68],
]

export const SUNK_BALL: Point[] = [
    [0, 190, 118],
    [0.472, 190, 118],
    [0.953, 81, 58],
    [0.983, 54, 54],
    [1, 54, 54],
]

export const OTHER_BALLS: Point[][] = [
    [
        [0, 225, 118],
        [0.455, 225, 118],
        [0.471, 221, 112],
        [0.578, 212, 66],
        [0.702, 201, 104],
        [1, 175, 93],
    ],
    [[0, 260, 118], [1, 260, 118]],
    [[0, 295, 118], [0.93, 295, 118], [1, 296, 116]],
    [[0, 330, 118], [1, 330, 118]],
    [
        [0, 208, 149],
        [0.458, 208, 149],
        [0.472, 206, 146],
        [0.702, 200, 136],
        [0.75, 199, 150],
        [1, 154, 185],
    ],
    [[0, 243, 149], [0.449, 243, 149], [0.455, 241, 146], [1, 237, 141]],
    [[0, 278, 149], [0.713, 278, 149], [1, 280, 146]],
    [[0, 313, 149], [1, 313, 149]],
    [
        [0, 225, 179],
        [0.444, 225, 179],
        [0.458, 223, 176],
        [0.658, 222, 176],
        [0.75, 221, 174],
        [0.76, 222, 175],
        [0.819, 224, 173],
        [1, 223, 169],
    ],
    [[0, 260, 179], [0.442, 260, 179], [0.449, 258, 176], [0.819, 256, 173], [1, 261, 174]],
    [[0, 295, 179], [0.751, 295, 179], [1, 296, 177]],
    [
        [0, 243, 210],
        [0.431, 243, 210],
        [0.444, 241, 207],
        [0.509, 242, 205],
        [0.658, 240, 203],
        [0.76, 239, 202],
        [1, 260, 241],
    ],
    [[0, 278, 210], [0.436, 278, 210], [0.442, 276, 207], [0.509, 274, 207], [1, 282, 208]],
    [[0, 260, 240], [0.418, 260, 240], [0.431, 256, 239], [1, 109, 301]],
]
