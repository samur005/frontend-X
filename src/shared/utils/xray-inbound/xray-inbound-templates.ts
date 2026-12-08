import {
    generatePassword,
    generateRealityKeyPair,
    generateShortId,
    generateSs2022Key,
    IRealityKeyPair
} from './xray-keys'

export type TInboundTemplateId =
    | 'vless-tcp-reality'
    | 'vless-xhttp-reality'
    | 'vless-tcp-tls'
    | 'vless-ws'
    | 'vless-grpc'
    | 'vless-xhttp'
    | 'vless-httpupgrade'
    | 'trojan-tcp-tls'
    | 'trojan-reality'
    | 'trojan-ws'
    | 'shadowsocks-2022'
    | 'shadowsocks-classic'
    | 'hysteria2'

export type TInboundGroup = 'vless' | 'trojan' | 'shadowsocks' | 'hysteria'

export interface IInboundTemplate {
    id: TInboundTemplateId
    group: TInboundGroup
    /** Default tag prefix, a numeric suffix is added when taken. */
    tagPrefix: string
    defaultPort: number
    reality: boolean
    tls: boolean
    path: boolean
    grpcServiceName: boolean
    ss2022: boolean
    ssClassic: boolean
}

export const INBOUND_TEMPLATES: IInboundTemplate[] = [
    {
        id: 'vless-tcp-reality',
        group: 'vless',
        tagPrefix: 'VLESS-REALITY',
        defaultPort: 443,
        reality: true,
        tls: false,
        path: false,
        grpcServiceName: false,
        ss2022: false,
        ssClassic: false
    },
    {
        id: 'vless-xhttp-reality',
        group: 'vless',
        tagPrefix: 'VLESS-XHTTP-REALITY',
        defaultPort: 443,
        reality: true,
        tls: false,
        path: true,
        grpcServiceName: false,
        ss2022: false,
        ssClassic: false
    },
    {
        id: 'vless-tcp-tls',
        group: 'vless',
        tagPrefix: 'VLESS-TLS',
        defaultPort: 443,
        reality: false,
        tls: true,
        path: false,
        grpcServiceName: false,
        ss2022: false,
        ssClassic: false
    },
    {
        id: 'vless-ws',
        group: 'vless',
        tagPrefix: 'VLESS-WS',
        defaultPort: 10080,
        reality: false,
        tls: false,
        path: true,
        grpcServiceName: false,
        ss2022: false,
        ssClassic: false
    },
    {
        id: 'vless-grpc',
        group: 'vless',
        tagPrefix: 'VLESS-GRPC',
        defaultPort: 10081,
        reality: false,
        tls: false,
        path: false,
        grpcServiceName: true,
        ss2022: false,
        ssClassic: false
    },
    {
        id: 'vless-xhttp',
        group: 'vless',
        tagPrefix: 'VLESS-XHTTP',
        defaultPort: 10082,
        reality: false,
        tls: false,
        path: true,
        grpcServiceName: false,
        ss2022: false,
        ssClassic: false
    },
    {
        id: 'vless-httpupgrade',
        group: 'vless',
        tagPrefix: 'VLESS-HTTPUPGRADE',
        defaultPort: 10083,
        reality: false,
        tls: false,
        path: true,
        grpcServiceName: false,
        ss2022: false,
        ssClassic: false
    },
    {
        id: 'trojan-tcp-tls',
        group: 'trojan',
        tagPrefix: 'TROJAN-TLS',
        defaultPort: 443,
        reality: false,
        tls: true,
        path: false,
        grpcServiceName: false,
        ss2022: false,
        ssClassic: false
    },
    {
        id: 'trojan-reality',
        group: 'trojan',
        tagPrefix: 'TROJAN-REALITY',
        defaultPort: 443,
        reality: true,
        tls: false,
        path: false,
        grpcServiceName: false,
        ss2022: false,
        ssClassic: false
    },
    {
        id: 'trojan-ws',
        group: 'trojan',
        tagPrefix: 'TROJAN-WS',
        defaultPort: 10084,
        reality: false,
        tls: false,
        path: true,
        grpcServiceName: false,
        ss2022: false,
        ssClassic: false
    },
    {
        id: 'shadowsocks-2022',
        group: 'shadowsocks',
        tagPrefix: 'SHADOWSOCKS-2022',
        defaultPort: 10085,
        reality: false,
        tls: false,
        path: false,
        grpcServiceName: false,
        ss2022: true,
        ssClassic: false
    },
    {
        id: 'shadowsocks-classic',
        group: 'shadowsocks',
        tagPrefix: 'SHADOWSOCKS',
        defaultPort: 10086,
        reality: false,
        tls: false,
        path: false,
        grpcServiceName: false,
        ss2022: false,
        ssClassic: true
    },
    {
        id: 'hysteria2',
        group: 'hysteria',
        tagPrefix: 'HYSTERIA2',
        defaultPort: 443,
        reality: false,
        tls: true,
        path: false,
        grpcServiceName: false,
        ss2022: false,
        ssClassic: false
    }
]

export const SS_CLASSIC_METHODS = ['chacha20-ietf-poly1305', 'aes-256-gcm', 'aes-128-gcm'] as const
export type TSsClassicMethod = (typeof SS_CLASSIC_METHODS)[number]

export const XHTTP_MODES = ['auto', 'packet-up', 'stream-up', 'stream-one'] as const

export interface IInboundFormValues {
    tag: string
    port: number | string
    listen: string
    /** Reality dest/target, e.g. "www.google.com:443". */
    realityTarget: string
    /** Reality serverNames (SNI list). */
    serverNames: string[]
    realityKeys: IRealityKeyPair
    shortIds: string[]
    /** ws / xhttp / httpupgrade path. */
    path: string
    /** ws / xhttp / httpupgrade host header. */
    host: string
    xhttpMode: string
    grpcServiceName: string
    /** TLS SNI. */
    tlsServerName: string
    certificateFile: string
    keyFile: string
    ss2022Password: string
    ssClassicMethod: TSsClassicMethod
}

export const suggestTag = (prefix: string, usedTags: Iterable<string>): string => {
    const used = new Set(usedTags)
    if (!used.has(prefix)) return prefix
    for (let i = 2; i < 1000; i++) {
        const candidate = `${prefix}-${i}`
        if (!used.has(candidate)) return candidate
    }
    return `${prefix}-${Date.now()}`
}

export const createDefaultFormValues = (
    template: IInboundTemplate,
    usedTags: Iterable<string>
): IInboundFormValues => ({
    tag: suggestTag(template.tagPrefix, usedTags),
    port: template.defaultPort,
    listen: '0.0.0.0',
    realityTarget: 'www.google.com:443',
    serverNames: ['www.google.com'],
    realityKeys: generateRealityKeyPair(),
    shortIds: [generateShortId()],
    path: template.path ? `/${generatePassword(8).toLowerCase()}` : '',
    host: '',
    xhttpMode: 'auto',
    grpcServiceName: template.grpcServiceName ? generatePassword(8).toLowerCase() : '',
    tlsServerName: '',
    certificateFile: '',
    keyFile: '',
    ss2022Password: generateSs2022Key(32),
    ssClassicMethod: 'chacha20-ietf-poly1305'
})

type TJson = Record<string, unknown>

const SNIFFING = {
    enabled: true,
    destOverride: ['http', 'tls', 'quic']
}

const buildRealitySettings = (values: IInboundFormValues): TJson => ({
    show: false,
    target: values.realityTarget.trim(),
    serverNames: values.serverNames.map((name) => name.trim()).filter(Boolean),
    privateKey: values.realityKeys.privateKey,
    shortIds: values.shortIds.map((id) => id.trim())
})

const buildTlsSettings = (values: IInboundFormValues): TJson => {
    const tls: TJson = {
        certificates: [
            {
                certificateFile: values.certificateFile.trim(),
                keyFile: values.keyFile.trim()
            }
        ]
    }
    if (values.tlsServerName.trim()) tls.serverName = values.tlsServerName.trim()
    return tls
}

const buildPathSettings = (values: IInboundFormValues): TJson => {
    const settings: TJson = { path: values.path.trim() || '/' }
    if (values.host.trim()) settings.host = values.host.trim()
    return settings
}

export const buildInboundFromTemplate = (
    template: IInboundTemplate,
    values: IInboundFormValues
): TJson => {
    const base: TJson = {
        tag: values.tag.trim(),
        listen: values.listen.trim() || '0.0.0.0',
        port: typeof values.port === 'string' ? values.port.trim() : values.port
    }

    switch (template.id) {
        case 'vless-tcp-reality':
            return {
                ...base,
                protocol: 'vless',
                settings: { clients: [], decryption: 'none' },
                streamSettings: {
                    network: 'tcp',
                    security: 'reality',
                    realitySettings: buildRealitySettings(values)
                },
                sniffing: SNIFFING
            }
        case 'vless-xhttp-reality':
            return {
                ...base,
                protocol: 'vless',
                settings: { clients: [], decryption: 'none' },
                streamSettings: {
                    network: 'xhttp',
                    xhttpSettings: {
                        ...buildPathSettings(values),
                        mode: values.xhttpMode || 'auto'
                    },
                    security: 'reality',
                    realitySettings: buildRealitySettings(values)
                },
                sniffing: SNIFFING
            }
        case 'vless-tcp-tls':
            return {
                ...base,
                protocol: 'vless',
                settings: { clients: [], decryption: 'none' },
                streamSettings: {
                    network: 'tcp',
                    security: 'tls',
                    tlsSettings: buildTlsSettings(values)
                },
                sniffing: SNIFFING
            }
        case 'vless-ws':
            return {
                ...base,
                protocol: 'vless',
                settings: { clients: [], decryption: 'none' },
                streamSettings: {
                    network: 'ws',
                    security: 'none',
                    wsSettings: buildPathSettings(values)
                },
                sniffing: SNIFFING
            }
        case 'vless-grpc':
            return {
                ...base,
                protocol: 'vless',
                settings: { clients: [], decryption: 'none' },
                streamSettings: {
                    network: 'grpc',
                    security: 'none',
                    grpcSettings: { serviceName: values.grpcServiceName.trim() }
                },
                sniffing: SNIFFING
            }
        case 'vless-xhttp':
            return {
                ...base,
                protocol: 'vless',
                settings: { clients: [], decryption: 'none' },
                streamSettings: {
                    network: 'xhttp',
                    security: 'none',
                    xhttpSettings: {
                        ...buildPathSettings(values),
                        mode: values.xhttpMode || 'auto'
                    }
                },
                sniffing: SNIFFING
            }
        case 'vless-httpupgrade':
            return {
                ...base,
                protocol: 'vless',
                settings: { clients: [], decryption: 'none' },
                streamSettings: {
                    network: 'httpupgrade',
                    security: 'none',
                    httpupgradeSettings: buildPathSettings(values)
                },
                sniffing: SNIFFING
            }
        case 'trojan-tcp-tls':
            return {
                ...base,
                protocol: 'trojan',
                settings: { clients: [] },
                streamSettings: {
                    network: 'tcp',
                    security: 'tls',
                    tlsSettings: buildTlsSettings(values)
                },
                sniffing: SNIFFING
            }
        case 'trojan-reality':
            return {
                ...base,
                protocol: 'trojan',
                settings: { clients: [] },
                streamSettings: {
                    network: 'tcp',
                    security: 'reality',
                    realitySettings: buildRealitySettings(values)
                },
                sniffing: SNIFFING
            }
        case 'trojan-ws':
            return {
                ...base,
                protocol: 'trojan',
                settings: { clients: [] },
                streamSettings: {
                    network: 'ws',
                    security: 'none',
                    wsSettings: buildPathSettings(values)
                },
                sniffing: SNIFFING
            }
        case 'shadowsocks-2022':
            return {
                ...base,
                protocol: 'shadowsocks',
                settings: {
                    clients: [],
                    method: '2022-blake3-aes-256-gcm',
                    password: values.ss2022Password.trim(),
                    network: 'tcp,udp'
                },
                sniffing: SNIFFING
            }
        case 'shadowsocks-classic':
            return {
                ...base,
                protocol: 'shadowsocks',
                settings: {
                    clients: [],
                    method: values.ssClassicMethod,
                    network: 'tcp,udp'
                },
                sniffing: SNIFFING
            }
        case 'hysteria2':
            return {
                ...base,
                protocol: 'hysteria',
                settings: { version: 2, clients: [] },
                streamSettings: {
                    network: 'hysteria',
                    hysteriaSettings: { version: 2 },
                    security: 'tls',
                    tlsSettings: { ...buildTlsSettings(values), alpn: ['h3'] }
                },
                sniffing: SNIFFING
            }
        default: {
            const exhaustive: never = template.id
            throw new Error(`Unknown template ${String(exhaustive)}`)
        }
    }
}
