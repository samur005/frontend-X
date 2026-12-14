import {
    OLCRTC_PROVIDER_LABELS,
    OLCRTC_PROVIDER_TRANSPORTS,
    TOlcrtcProvider,
    TOlcrtcTransport
} from '@shared/api/olcrtc-contract'

export function formatBytes(value: number): string {
    if (!value) {
        return '0 B'
    }
    const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB']
    let size = value
    let unit = 0
    while (size >= 1024 && unit < units.length - 1) {
        size /= 1024
        unit += 1
    }
    return `${size.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`
}

export const providerOptions = () =>
    (Object.keys(OLCRTC_PROVIDER_LABELS) as TOlcrtcProvider[]).map((value) => ({
        value,
        label: OLCRTC_PROVIDER_LABELS[value]
    }))

/** Transports valid for a provider; '' = provider default. */
export const transportOptions = (provider: TOlcrtcProvider, defaultLabel: string) => [
    { value: '', label: `${defaultLabel} (${OLCRTC_PROVIDER_TRANSPORTS[provider][0]})` },
    ...OLCRTC_PROVIDER_TRANSPORTS[provider].map((value: TOlcrtcTransport) => ({
        value,
        label: value
    }))
]

export function isTransportValid(provider: TOlcrtcProvider, transport: string): boolean {
    return (
        transport === '' ||
        (OLCRTC_PROVIDER_TRANSPORTS[provider] as readonly string[]).includes(transport)
    )
}
