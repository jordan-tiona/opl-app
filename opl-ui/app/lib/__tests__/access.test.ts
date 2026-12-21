import { isAdminPath } from '../access'

describe('isAdminPath', () => {
    it('covers the admin pages and the pages under them', () => {
        for (const path of ['/dashboard', '/players', '/players/4', '/sessions/2', '/matches']) {
            expect(isAdminPath(path)).toBe(true)
        }
    })

    it("leaves players' pages alone, even ones that start the same way", () => {
        for (const path of ['/profile', '/standings', '/messages', '/score/3', '/matchesx']) {
            expect(isAdminPath(path)).toBe(false)
        }
    })
})
