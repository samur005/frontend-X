import { decode, decodeURLSafe } from '@stablelib/base64'

/** Protocols accepted by backend-X (`XRayConfig.ALLOWED_PROTOCOLS`). */
export const BACKEND_ALLOWED_PROTOCOLS = [
    'dokodemo-door',
    'http',
    'hysteria',
    'mixed',
    'shadowsocks',
    'trojan',
    'tun',
    'tunnel',
    'vless',
    'wireguard'
] as const

/** Transport networks accepted by backend-X (`XRayConfig.ALLOWED_NETWORKS`). */
export const BACKEND_ALLOWED_NETWORKS = [
    'grpc',
    'httpupgrade',
    'hysteria',
    'kcp',
    'raw',
    'tcp',
    'ws',
    'xhttp'
] as const

export const ALLOWED_SECURITIES = ['none', 'tls', 'reality'] as const

const SS2022_METHODS = new Set(['2022-blake3-aes-256-gcm'])

export type TValidationCode =
    | 'profile-not-object'
    | 'inbounds-not-array'
    | 'inbound-not-object'
    | 'tag-required'
    | 'tag-invalid-chars'
    | 'tag-duplicate'
    | 'tag-used-in-other-profile'
    | 'port-required'
    | 'port-invalid'
    | 'port-in-use'
    | 'protocol-required'
    | 'protocol-unsupported'
    | 'network-unsupported'
    | 'security-unsupported'
    | 'reality-private-key-missing'
    | 'reality-private-key-invalid'
    | 'reality-short-ids-missing'
    | 'reality-short-id-invalid'
    | 'reality-server-names-missing'
    | 'reality-target-missing'
    | 'tls-certificates-missing'
    | 'vless-decryption-missing'
    | 'ss-method-required'
    | 'ss2022-password-missing'
    | 'ss2022-key-length'

export interface IValidationIssue {
    code: TValidationCode
    /** Field in the modal form this issue belongs to (for inline errors). */
    field?:
        | 'tag'
        | 'port'
        | 'realityTarget'
        | 'serverNames'
        | 'privateKey'
        | 'shortIds'
        | 'certificateFile'
        | 'ssPassword'
        | 'profile'
    params?: Record<string, number | string>
}

type TJson = Record<string, unknown>

const isObject = (value: unknown): value is TJson =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

const getObject = (value: unknown, key: string): TJson | undefined => {
    if (!isObject(value)) return undefined
    const child = value[key]
    return isObject(child) ? child : undefined
}

interface IPortRange {
    from: number
    to: number
}

/** Parses Xray port: number, "443", "1000-2000", "80,443", "1000-2000,3000". */
export const parsePortSpec = (port: unknown): IPortRange[] | null => {
    if (typeof port === 'number') {
        return Number.isInteger(port) && port >= 1 && port <= 65535
            ? [{ from: port, to: port }]
            : null
    }
    if (typeof port !== 'string' || port.trim() === '') return null

    const ranges: IPortRange[] = []
    for (const part of port.split(',')) {
        const piece = part.trim()
        const match = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(piece)
        if (!match) return null
        const from = Number(match[1])
        const to = match[2] === undefined ? from : Number(match[2])
        if (from < 1 || to > 65535 || from > to) return null
        ranges.push({ from, to })
    }
    return ranges.length > 0 ? ranges : null
}

const rangesOverlap = (a: IPortRange[], b: IPortRange[]): boolean =>
    a.some((ra) => b.some((rb) => ra.from <= rb.to && rb.from <= ra.to))

const UDP_ONLY_NETWORKS = new Set(['hysteria', 'kcp'])

type TTransport = 'tcp' | 'udp'

const getTransports = (inbound: TJson): Set<TTransport> => {
    const stream = getObject(inbound, 'streamSettings')
    const network = typeof stream?.network === 'string' ? stream.network : 'tcp'
    const result = new Set<TTransport>()

    if (UDP_ONLY_NETWORKS.has(network)) {
        result.add('udp')
        return result
    }

    if (inbound.protocol === 'shadowsocks') {
        const settings = getObject(inbound, 'settings')
        const ssNetwork = typeof settings?.network === 'string' ? settings.network : 'tcp'
        if (ssNetwork.includes('tcp')) result.add('tcp')
        if (ssNetwork.includes('udp')) result.add('udp')
        if (result.size === 0) result.add('tcp')
        return result
    }

    result.add('tcp')
    return result
}

const getListen = (inbound: TJson): string =>
    typeof inbound.listen === 'string' && inbound.listen.trim() !== ''
        ? inbound.listen.trim()
        : '0.0.0.0'

const isWildcardListen = (listen: string): boolean =>
    listen === '0.0.0.0' || listen === '::' || listen === '[::]'

const listensOverlap = (a: string, b: string): boolean =>
    a === b || isWildcardListen(a) || isWildcardListen(b)

const decodeKeyLength = (value: string): number => {
    const trimmed = value.trim()
    if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(trimmed)) return -1
    try {
        const bytes = /[-_]/.test(trimmed) ? decodeURLSafe(trimmed) : decode(trimmed)
        return bytes.length
    } catch {
        try {
            return decodeURLSafe(trimmed.replace(/\+/g, '-').replace(/\//g, '_')).length
        } catch {
            return -1
        }
    }
}

export const isValidShortId = (value: unknown): boolean =>
    typeof value === 'string' && /^([0-9a-fA-F]{2}){0,8}$/.test(value)

/** Parses profile JSON text (used when the profile config arrives as a string). */
export const parseProfileJson = (
    text: string
): { config: TJson; issue?: undefined } | { config?: undefined; issue: IValidationIssue } => {
    try {
        const parsed: unknown = JSON.parse(text)
        if (!isObject(parsed)) return { issue: { code: 'profile-not-object', field: 'profile' } }
        return { config: parsed }
    } catch {
        return { issue: { code: 'profile-not-object', field: 'profile' } }
    }
}

const getProfileInbounds = (config: unknown): { inbounds: unknown[]; issue?: IValidationIssue } => {
    if (!isObject(config)) {
        return { inbounds: [], issue: { code: 'profile-not-object', field: 'profile' } }
    }
    if (config.inbounds === undefined) return { inbounds: [] }
    if (!Array.isArray(config.inbounds)) {
        return { inbounds: [], issue: { code: 'inbounds-not-array', field: 'profile' } }
    }
    return { inbounds: config.inbounds }
}

export const getInboundTags = (config: unknown): string[] => {
    const { inbounds } = getProfileInbounds(config)
    return inbounds
        .map((inbound) => (isObject(inbound) && typeof inbound.tag === 'string' ? inbound.tag : ''))
        .filter(Boolean)
}

/** Validates a single inbound (the one being added). */
export const validateInbound = (inbound: unknown): IValidationIssue[] => {
    const issues: IValidationIssue[] = []
    if (!isObject(inbound)) return [{ code: 'inbound-not-object' }]

    // tag
    const tag = inbound.tag
    if (typeof tag !== 'string' || tag.trim() === '') {
        issues.push({ code: 'tag-required', field: 'tag' })
    } else if (tag.includes(',')) {
        issues.push({ code: 'tag-invalid-chars', field: 'tag' })
    }

    // port
    if (inbound.port === undefined || inbound.port === null || inbound.port === '') {
        issues.push({ code: 'port-required', field: 'port' })
    } else if (!parsePortSpec(inbound.port)) {
        issues.push({ code: 'port-invalid', field: 'port' })
    }

    // protocol
    const protocol = inbound.protocol
    if (typeof protocol !== 'string' || protocol === '') {
        issues.push({ code: 'protocol-required' })
    } else if (!(BACKEND_ALLOWED_PROTOCOLS as readonly string[]).includes(protocol)) {
        issues.push({ code: 'protocol-unsupported', params: { protocol } })
    }

    const stream = getObject(inbound, 'streamSettings')
    const network = stream?.network
    if (
        network !== undefined &&
        (typeof network !== 'string' ||
            !(BACKEND_ALLOWED_NETWORKS as readonly string[]).includes(network))
    ) {
        issues.push({ code: 'network-unsupported', params: { network: String(network) } })
    }

    const security = stream?.security
    if (
        security !== undefined &&
        (typeof security !== 'string' ||
            !(ALLOWED_SECURITIES as readonly string[]).includes(security))
    ) {
        issues.push({ code: 'security-unsupported', params: { security: String(security) } })
    }

    if (security === 'reality') {
        const reality = getObject(stream, 'realitySettings')
        const privateKey = reality?.privateKey
        if (typeof privateKey !== 'string' || privateKey.trim() === '') {
            issues.push({ code: 'reality-private-key-missing', field: 'privateKey' })
        } else if (decodeKeyLength(privateKey) !== 32) {
            issues.push({ code: 'reality-private-key-invalid', field: 'privateKey' })
        }

        const shortIds = reality?.shortIds
        if (!Array.isArray(shortIds) || shortIds.length === 0) {
            issues.push({ code: 'reality-short-ids-missing', field: 'shortIds' })
        } else {
            for (const shortId of shortIds) {
                if (!isValidShortId(shortId)) {
                    issues.push({
                        code: 'reality-short-id-invalid',
                        field: 'shortIds',
                        params: { shortId: String(shortId) }
                    })
                }
            }
        }

        const serverNames = reality?.serverNames
        if (
            !Array.isArray(serverNames) ||
            serverNames.filter((name) => typeof name === 'string' && name.trim() !== '').length ===
                0
        ) {
            issues.push({ code: 'reality-server-names-missing', field: 'serverNames' })
        }

        const target = reality?.target ?? reality?.dest
        if (!(typeof target === 'string' && target.trim() !== '') && typeof target !== 'number') {
            issues.push({ code: 'reality-target-missing', field: 'realityTarget' })
        }
    }

    if (security === 'tls') {
        const tls = getObject(stream, 'tlsSettings')
        const certificates = tls?.certificates
        const hasCertificate =
            Array.isArray(certificates) &&
            certificates.some((cert) => {
                if (!isObject(cert)) return false
                const hasFile =
                    typeof cert.certificateFile === 'string' && cert.certificateFile.trim() !== ''
                const hasInline = Array.isArray(cert.certificate) && cert.certificate.length > 0
                const hasKeyFile = typeof cert.keyFile === 'string' && cert.keyFile.trim() !== ''
                const hasKeyInline = Array.isArray(cert.key) && cert.key.length > 0
                return (hasFile || hasInline) && (hasKeyFile || hasKeyInline)
            })
        if (!hasCertificate) {
            issues.push({ code: 'tls-certificates-missing', field: 'certificateFile' })
        }
    }

    if (protocol === 'vless') {
        const settings = getObject(inbound, 'settings')
        if (typeof settings?.decryption !== 'string' || settings.decryption === '') {
            issues.push({ code: 'vless-decryption-missing' })
        }
    }

    if (protocol === 'shadowsocks') {
        const settings = getObject(inbound, 'settings')
        const method = settings?.method
        if (typeof method !== 'string' || method === '') {
            issues.push({ code: 'ss-method-required' })
        } else if (SS2022_METHODS.has(method) || method.startsWith('2022-')) {
            const password = settings?.password
            if (typeof password !== 'string' || password === '') {
                issues.push({ code: 'ss2022-password-missing', field: 'ssPassword' })
            } else if (decodeKeyLength(password) !== 32) {
                issues.push({ code: 'ss2022-key-length', field: 'ssPassword' })
            }
        }
    }

    return issues
}

export interface IProfileValidationContext {
    /** Configs of other profiles, to check the global tag uniqueness (DB unique on tag). */
    otherProfileConfigs?: unknown[]
}

/** Profile-wide checks for a new inbound against the profile it is added to. */
export const validateInboundAgainstProfile = (
    profileConfig: unknown,
    inbound: unknown,
    context: IProfileValidationContext = {}
): IValidationIssue[] => {
    const issues: IValidationIssue[] = []
    const { inbounds, issue } = getProfileInbounds(profileConfig)
    if (issue) issues.push(issue)
    if (!isObject(inbound)) return issues

    const tag = typeof inbound.tag === 'string' ? inbound.tag.trim() : ''
    if (tag) {
        const duplicate = inbounds.some((existing) => isObject(existing) && existing.tag === tag)
        if (duplicate) issues.push({ code: 'tag-duplicate', field: 'tag', params: { tag } })

        for (const other of context.otherProfileConfigs ?? []) {
            if (getInboundTags(other).includes(tag)) {
                issues.push({
                    code: 'tag-used-in-other-profile',
                    field: 'tag',
                    params: { tag }
                })
                break
            }
        }
    }

    const portRanges = parsePortSpec(inbound.port)
    if (portRanges) {
        const newListen = getListen(inbound)
        const newTransports = getTransports(inbound)

        for (const existing of inbounds) {
            if (!isObject(existing)) continue
            const existingRanges = parsePortSpec(existing.port)
            if (!existingRanges || !rangesOverlap(portRanges, existingRanges)) continue
            if (!listensOverlap(newListen, getListen(existing))) continue

            const existingTransports = getTransports(existing)
            const sharedTransport = [...newTransports].some((t) => existingTransports.has(t))
            if (!sharedTransport) continue

            issues.push({
                code: 'port-in-use',
                field: 'port',
                params: {
                    port: String(inbound.port),
                    tag: typeof existing.tag === 'string' ? existing.tag : '?'
                }
            })
            break
        }
    }

    return issues
}

/** Returns a copy of the profile config with the inbound appended. */
export const appendInboundToProfile = (profileConfig: unknown, inbound: TJson): TJson => {
    if (!isObject(profileConfig)) {
        throw new Error('Profile config is not an object')
    }
    const clone = structuredClone(profileConfig) as TJson
    const inbounds = Array.isArray(clone.inbounds) ? clone.inbounds : []
    clone.inbounds = [...inbounds, structuredClone(inbound)]
    return clone
}
