import { getStringFromLocalisedString } from 'ccmoddb/build/src/api'
import type { LocalizedString } from 'ccmoddb/build/src/types'

export function getHtmlFromCrosscodeText(
    label: LocalizedString,
    options: { stripColors?: boolean; stripIcons?: boolean } = {}
): string {
    let text = getStringFromLocalisedString(label)

    text = getHtmlFromCrosscodeTextColors(text, options.stripColors)
    text = getHtmlFromCrosscodeTextIcons(text, options.stripIcons)

    return text
}

const icons: Record<string, string> = {}

export function getHtmlFromCrosscodeTextIcons(text: string, justRemove?: boolean) {
    text = text.replace(/\\i\[([^\]]*)\]/g, (_substr, iconName) => {
        if (justRemove) return ''
        const iconHtml = icons[iconName] ?? ''
        return iconHtml
    })

    return text
}

/* shamelessly stolen from crosscode-map-editor */
const textColors = [
    null, // \c[0] White
    '#ff6969', // \c[1] Red
    '#65ff89', // \c[2] Green
    '#ffe430', // \c[3] Yellow
    '#808080', // \c[4] Gray
    '#ff8932', // \c[5] Orange, only used for small font in vanilla
]

export function getHtmlFromCrosscodeTextColors(text: string, justRemove?: boolean): string {
    let inSpan = false
    text = text.replace(/\\c\[(\d+)\]|$/g, (substr, colorIndex) => {
        if (justRemove) return ''
        const color = textColors[+colorIndex]
        let replacement = ''
        if (inSpan) {
            replacement += '</span>'
            inSpan = false
        }
        if (color) {
            replacement += `<span style="color: ${color}">`
            inSpan = true
        } else if (color !== null) {
            //preserve the original color code untouched.
            replacement += substr
        }
        return replacement
    })

    return text
}
