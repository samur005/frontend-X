export interface SubscriptionHeader {
    key: string
    value: string
}

const COLOR_HEADER = 'color-profile'

const presets = {
    turquoise: {
        backgroundColors: ['#081B25FF', '#12424BFF'],
        buttonColor: '#22CFC1FF',
        subsHeaderColor: '#10313DFF'
    },
    violet: {
        backgroundColors: ['#191842FF', '#352568FF'],
        buttonColor: '#7057DAFF',
        subsHeaderColor: '#292455FF'
    },
    graphite: {
        backgroundColors: ['#11151AFF', '#262B32FF'],
        buttonColor: '#B4C0CEFF',
        subsHeaderColor: '#20262EFF'
    }
}

type Preset = keyof typeof presets
export type SubscriptionColorChoice = Preset | 'none' | 'custom'

const isColorHeader = ({ key }: SubscriptionHeader) => key.trim().toLowerCase() === COLOR_HEADER

export function getSubscriptionColorChoice(headers: SubscriptionHeader[]): SubscriptionColorChoice {
    const matches = headers.filter(isColorHeader)
    if (matches.length === 0) return 'none'
    if (matches.length > 1) return 'custom'
    try {
        const color = JSON.parse(matches[0].value)
        if (!color || typeof color !== 'object' || Array.isArray(color)) return 'custom'
        const expectedKeys = Object.keys(presets.turquoise)
        if (
            !expectedKeys.every((key) => Object.hasOwn(color, key)) ||
            Object.keys(color).length !== expectedKeys.length
        )
            return 'custom'
        for (const [id, preset] of Object.entries(presets)) {
            if (
                JSON.stringify(color.backgroundColors) ===
                    JSON.stringify(preset.backgroundColors) &&
                color.buttonColor === preset.buttonColor &&
                color.subsHeaderColor === preset.subsHeaderColor
            )
                return id as Preset
        }
    } catch {
        // Preserve manually configured and encoded header values until a choice is explicitly made.
    }
    return 'custom'
}

export function setSubscriptionColorChoice(
    headers: SubscriptionHeader[],
    choice: string | null
): SubscriptionHeader[] {
    if (choice === 'none') return headers.filter((item) => !isColorHeader(item))
    if (choice === null || !Object.hasOwn(presets, choice)) return headers
    return [
        ...headers.filter((item) => !isColorHeader(item)),
        { key: COLOR_HEADER, value: JSON.stringify(presets[choice as Preset]) }
    ]
}
