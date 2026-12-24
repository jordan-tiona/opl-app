import { splitLinks } from '~/lib'

describe('splitLinks', () => {
    // The same cases as tests/test_plain_text.py in the API
    it.each([
        ['See https://a.example/x?y=1.', ['https://a.example/x?y=1']],
        ['(www.a.example), or bit.ly/x!', ['www.a.example', 'bit.ly/x']],
        ['maps.google.com and HTTP://b.example', ['maps.google.com', 'HTTP://b.example']],
        ['Email bob@gmail.com. Tuesday.See you at 7.30', []],
        ['Awww... sorry. Awww.nice', []],
        ['evil.com:8080/x youtube.com?v=1 a.org#b', ['evil.com:8080/x', 'youtube.com?v=1', 'a.org#b']],
        ['example.com.au john.net@gmail.com a.com-b', []],
        ['ma\u00f1ana.com or man\u0303ana.com', ['ma\u00f1ana.com', 'man\u0303ana.com']],
        ['\u201chttps://a.example/x\u201d \u2018www.b.example\u2019 c.com\u2026', ['https://a.example/x', 'www.b.example', 'c.com']],
        ['<https://a.example/x> [https://b.example/y]', ['https://a.example/x', 'https://b.example/y']],
        ['(https://a.example/Pool_(cue_sports)), b.com/x_[1]', ['https://a.example/Pool_(cue_sports)', 'b.com/x_[1]']],
    ])('%s', (text, links) => {
        const parts = splitLinks(text)

        expect(parts.filter((p) => p.url).map((p) => p.text)).toEqual(links)
        expect(parts.map((p) => p.text).join('')).toBe(text)
    })

    it('only ever makes web links, and knows where they really go', () => {
        expect(splitLinks('javascript:alert(1)//x data:text/html,x').some((p) => p.url)).toBe(false)
        expect(splitLinks('https://www.csopl.com@evil.example/')[0].url?.hostname).toBe('evil.example')
        expect(splitLinks('https://').some((p) => p.url)).toBe(false)
        expect(splitLinks('ma\u00f1ana.com')[0].url?.hostname).toBe('xn--maana-pta.com')
    })
})
