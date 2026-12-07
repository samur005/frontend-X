import { CSSProperties, SVGProps } from 'react'

/**
 * Remnawave-X protocol icons in the same outline style as the Tabler icons
 * used across the panel (24px grid, 2px stroke, round caps, currentColor).
 * Drop-in for react-icons: `size` defaults to 1em, `color` sets the stroke.
 */
export interface IProtocolIconProps extends Omit<SVGProps<SVGSVGElement>, 'color' | 'ref'> {
    color?: string
    size?: number | string
    style?: CSSProperties
    title?: string
}

function ProtocolIconBase(props: IProtocolIconProps & { children: React.ReactNode }) {
    const { children, color, size = '1em', style, title, ...rest } = props
    return (
        <svg
            aria-hidden={title ? undefined : true}
            fill="none"
            height={size}
            role={title ? 'img' : undefined}
            stroke={color ?? 'currentColor'}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            style={{ verticalAlign: 'middle', flexShrink: 0, ...style }}
            viewBox="0 0 24 24"
            width={size}
            xmlns="http://www.w3.org/2000/svg"
            {...rest}
        >
            {title ? <title>{title}</title> : null}
            {children}
        </svg>
    )
}

/**
 * qWDTT: two endpoints joined by a tunnel that hops through a TURN relay
 * (the square on top), i.e. WireGuard over DTLS/TURN.
 */
export function QwdttIcon(props: IProtocolIconProps) {
    return (
        <ProtocolIconBase {...props}>
            <circle cx="5" cy="17" r="2" />
            <circle cx="19" cy="17" r="2" />
            <rect height="5" rx="1.5" width="5" x="9.5" y="3.5" />
            <path d="M6.4 15.4c1.3 -1.7 2.3 -3.9 3.1 -6.4" />
            <path d="M17.6 15.4c-1.3 -1.7 -2.3 -3.9 -3.1 -6.4" />
        </ProtocolIconBase>
    )
}

/**
 * AmneziaWG: a shield (WireGuard tunnel) with a junk-packet zigzag inside,
 * standing for the obfuscation layer.
 */
export function AwgIcon(props: IProtocolIconProps) {
    return (
        <ProtocolIconBase {...props}>
            <path d="M12 3a12 12 0 0 0 8.5 3a12 12 0 0 1 -8.5 15a12 12 0 0 1 -8.5 -15a12 12 0 0 0 8.5 -3" />
            <path d="M8 12.5l2 -2.5l2 2.5l2 -2.5l2 2.5" />
        </ProtocolIconBase>
    )
}

/**
 * olcRTC: a video-call camera whose lens carries a key notch, i.e. traffic
 * hidden inside a WebRTC call room.
 */
export function OlcrtcIcon(props: IProtocolIconProps) {
    return (
        <ProtocolIconBase {...props}>
            <rect height="12" rx="2" width="13" x="3" y="6" />
            <path d="M16 10l4.5 -2.5v9l-4.5 -2.5" />
            <circle cx="8" cy="12" r="1.8" />
            <path d="M9.8 12h3.2" />
            <path d="M12 12v1.6" />
        </ProtocolIconBase>
    )
}

/**
 * AnyTLS: a padlock (TLS) with uneven padding bars beside it, standing for the
 * randomised record padding that hides the inner traffic pattern.
 */
export function AnytlsIcon(props: IProtocolIconProps) {
    return (
        <ProtocolIconBase {...props}>
            <rect height="9" rx="2" width="11" x="3" y="11" />
            <path d="M5.5 11v-3a3 3 0 0 1 6 0v3" />
            <path d="M8.5 15v1.5" />
            <path d="M17 8h4" />
            <path d="M17 12h2.5" />
            <path d="M17 16h4" />
        </ProtocolIconBase>
    )
}

/**
 * naive: a browser window with a forward arrow, standing for the naive proxy
 * that tunnels HTTPS/QUIC traffic as ordinary web requests.
 */
export function NaiveIcon(props: IProtocolIconProps) {
    return (
        <ProtocolIconBase {...props}>
            <rect height="14" rx="2" width="18" x="3" y="5" />
            <path d="M3 9h18" />
            <circle cx="6.5" cy="7" r="0.5" fill="currentColor" />
            <circle cx="9" cy="7" r="0.5" fill="currentColor" />
            <path d="M8 13l3 3l3 -3" />
            <path d="M11 10v6" />
        </ProtocolIconBase>
    )
}

/**
 * mieru: a stack of shuffled packets (the protocol's random padding and
 * traffic pattern) leaving a box, standing for the mita server.
 */
export function MieruIcon(props: IProtocolIconProps) {
    return (
        <ProtocolIconBase {...props}>
            <path d="M4 7h7" />
            <path d="M4 12h11" />
            <path d="M4 17h5" />
            <path d="M14 7h1" />
            <path d="M18 12h2" />
            <path d="M12 17h4" />
            <path d="M18 4l3 3l-3 3" />
            <path d="M19 14l2 3l-2 3" />
        </ProtocolIconBase>
    )
}
