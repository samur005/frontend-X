export interface IMobileModifiers {
    alt: boolean
    ctrl: boolean
}

export const NO_MOBILE_MODIFIERS: IMobileModifiers = { alt: false, ctrl: false }

export type TMobileArrow = 'A' | 'B' | 'C' | 'D'

const ESC = '\x1b'

export function mobileArrowKey(direction: TMobileArrow, applicationCursorMode: boolean): string {
    return `${ESC}${applicationCursorMode ? 'O' : '['}${direction}`
}

function controlCharacter(data: string): string {
    const code = data.charCodeAt(0)
    if (data === ' ') return '\x00'
    if (data === '?') return '\x7f'
    if ((code >= 64 && code <= 95) || (code >= 97 && code <= 122)) {
        return String.fromCharCode(code & 31)
    }
    return data
}

/**
 * Ctrl/Alt on a touch keyboard are one-shot modifiers. Never consume them
 * on terminal-generated reports (e.g. focus or device status) or a paste.
 */
export function applyMobileModifiers(data: string, modifiers: IMobileModifiers) {
    if (!modifiers.alt && !modifiers.ctrl) return { consumed: false, data }

    const arrow =
        data.length === 3 &&
        data[0] === ESC &&
        (data[1] === '[' || data[1] === 'O') &&
        'ABCD'.includes(data[2])
            ? data[2]
            : null
    if (arrow) {
        const mode = 1 + (modifiers.alt ? 2 : 0) + (modifiers.ctrl ? 4 : 0)
        return { consumed: true, data: `${ESC}[1;${mode}${arrow}` }
    }

    if ([...data].length !== 1) return { consumed: false, data }

    const result = modifiers.ctrl ? controlCharacter(data) : data
    return { consumed: true, data: modifiers.alt ? ESC + result : result }
}
