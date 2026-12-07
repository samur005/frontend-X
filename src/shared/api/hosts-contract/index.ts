import {
    CloneHostCommand as OfficialCloneHostCommand,
    CreateHostCommand as OfficialCreateHostCommand,
    GetHostCommand as OfficialGetHostCommand,
    GetHostsCommand as OfficialGetHostsCommand,
    UpdateHostCommand as OfficialUpdateHostCommand,
    UpdateManyHostsCommand as OfficialUpdateManyHostsCommand
} from '@remnawave/backend-contract'
import { z } from 'zod'

/**
 * Remnawave-X: a host can be a qWDTT, an AmneziaWG (AWG), an olcRTC, an AnyTLS,
 * a naive or a mieru host. Such a host has no Xray inbound, is bound to exactly one node and becomes a
 * separate qwdtt://, vpn://, olcrtc://, anytls://, naive+https:// or mierus:// entry in the subscription. The
 * official contract would strip `isQwdtt` / `isAwg` / `isOlcrtc` / `isAnytls` / `isNaive` /
 * `isMieru`, so it
 * is extended here.
 */

export type THostKind = 'anytls' | 'awg' | 'mieru' | 'naive' | 'olcrtc' | 'qwdtt' | 'xray'

export const HostItemSchema = OfficialGetHostCommand.ResponseSchema.shape.response.extend({
    isQwdtt: z.boolean().default(false),
    isAwg: z.boolean().default(false),
    isOlcrtc: z.boolean().default(false),
    isAnytls: z.boolean().default(false),
    isNaive: z.boolean().default(false),
    isMieru: z.boolean().default(false)
})

const withItem = <S extends z.ZodObject<{ response: z.ZodTypeAny }>>(schema: S) =>
    schema.extend({ response: HostItemSchema })

export const GetHostResponseSchema = withItem(OfficialGetHostCommand.ResponseSchema)
export const CreateHostResponseSchema = withItem(OfficialCreateHostCommand.ResponseSchema)
export const UpdateHostResponseSchema = withItem(OfficialUpdateHostCommand.ResponseSchema)
export const CloneHostResponseSchema = withItem(OfficialCloneHostCommand.ResponseSchema)
export const GetHostsResponseSchema = OfficialGetHostsCommand.ResponseSchema.extend({
    response: z.array(HostItemSchema)
})

export const CreateHostRequestBodySchema = OfficialCreateHostCommand.RequestBodySchema.extend({
    inbound: OfficialCreateHostCommand.RequestBodySchema.shape.inbound.optional(),
    isQwdtt: z.boolean().optional(),
    isAwg: z.boolean().optional(),
    isOlcrtc: z.boolean().optional(),
    isAnytls: z.boolean().optional(),
    isNaive: z.boolean().optional(),
    isMieru: z.boolean().optional()
}).superRefine((value, ctx) => {
    if (
        [
            value.isQwdtt,
            value.isAwg,
            value.isOlcrtc,
            value.isAnytls,
            value.isNaive,
            value.isMieru
        ].filter(Boolean).length > 1
    ) {
        ctx.addIssue({
            code: 'custom',
            message:
                'Хост может быть только одного типа: qWDTT, AWG, olcRTC, AnyTLS, naive или mieru',
            path: [
                value.isMieru
                    ? 'isMieru'
                    : value.isNaive
                      ? 'isNaive'
                      : value.isAnytls
                        ? 'isAnytls'
                        : value.isOlcrtc
                          ? 'isOlcrtc'
                          : 'isAwg'
            ]
        })
        return
    }
    if (
        value.isQwdtt ||
        value.isAwg ||
        value.isOlcrtc ||
        value.isAnytls ||
        value.isNaive ||
        value.isMieru
    ) {
        if (!value.nodes || value.nodes.length !== 1) {
            ctx.addIssue({
                code: 'custom',
                message: value.isMieru
                    ? 'Выберите одну ноду для хоста mieru'
                    : value.isNaive
                      ? 'Выберите одну ноду для хоста naive'
                      : value.isAnytls
                        ? 'Выберите одну ноду для хоста AnyTLS'
                        : value.isOlcrtc
                          ? 'Выберите одну ноду для хоста olcRTC'
                          : value.isAwg
                            ? 'Выберите одну ноду для хоста AWG'
                            : 'Выберите одну ноду для хоста qWDTT',
                path: ['nodes']
            })
        }
        return
    }
    if (!value.inbound?.configProfileUuid || !value.inbound.configProfileInboundUuid) {
        ctx.addIssue({
            code: 'custom',
            message: 'Config profile inbound is required',
            path: ['inbound']
        })
    }
})

export const UpdateHostRequestBodySchema = OfficialUpdateHostCommand.RequestBodySchema.extend({
    isQwdtt: z.boolean().optional(),
    isAwg: z.boolean().optional(),
    isOlcrtc: z.boolean().optional(),
    isAnytls: z.boolean().optional(),
    isNaive: z.boolean().optional(),
    isMieru: z.boolean().optional()
})

/** Bulk edit: without these keys zod would strip the host type change. */
export const UpdateManyHostsRequestBodySchema =
    OfficialUpdateManyHostsCommand.RequestBodySchema.extend({
        isQwdtt: z.boolean().optional(),
        isAwg: z.boolean().optional(),
        isOlcrtc: z.boolean().optional(),
        isAnytls: z.boolean().optional(),
        isNaive: z.boolean().optional(),
        isMieru: z.boolean().optional()
    })

export type TUpdateManyHostsRequestBody = z.infer<typeof UpdateManyHostsRequestBodySchema>

export function hostKindOf(host: {
    isAnytls?: boolean | null
    isAwg?: boolean | null
    isMieru?: boolean | null
    isNaive?: boolean | null
    isOlcrtc?: boolean | null
    isQwdtt?: boolean | null
}): THostKind {
    if (host.isMieru) return 'mieru'
    if (host.isNaive) return 'naive'
    if (host.isAnytls) return 'anytls'
    if (host.isOlcrtc) return 'olcrtc'
    if (host.isAwg) return 'awg'
    if (host.isQwdtt) return 'qwdtt'
    return 'xray'
}

export type THostItem = z.infer<typeof HostItemSchema>
export type TCreateHostRequestBody = z.infer<typeof CreateHostRequestBodySchema>
export type TUpdateHostRequestBody = z.infer<typeof UpdateHostRequestBodySchema>

export type TQwdttPeerSource = 'host' | 'node' | 'subHost'

const PRIVATE_V4 = [
    /^10\./,
    /^127\./,
    /^192\.168\./,
    /^172\.(1[6-9]|2\d|3[01])\./,
    /^169\.254\./,
    /^0\./
]

export function peerHostname(value: string): string {
    const trimmed = value.trim()
    if (trimmed.startsWith('[')) {
        const end = trimmed.indexOf(']')
        return end > 0 ? trimmed.slice(1, end) : trimmed
    }
    const parts = trimmed.split(':')
    return parts.length === 2 ? parts[0] : trimmed
}

export function isPrivateOrLocalPeerHost(value: string): boolean {
    const host = peerHostname(value).toLowerCase()
    if (!host) return true
    if (host === 'localhost' || host.endsWith('.localhost')) return true
    if (PRIVATE_V4.some((re) => re.test(host))) return true
    if (
        host === '::1' ||
        host === '::' ||
        /^f[cd][0-9a-f]{2}:/.test(host) ||
        host.startsWith('fe80:')
    )
        return true
    return false
}

function dtlsPort(listenAddr: string): number {
    const idx = listenAddr.lastIndexOf(':')
    const port = idx < 0 ? NaN : Number(listenAddr.slice(idx + 1))
    return Number.isInteger(port) && port > 0 ? port : 56000
}

function withPort(host: string, port: number): string {
    const trimmed = host.trim()
    const last = trimmed.lastIndexOf(':')
    if (last > 0 && !trimmed.startsWith('[') && trimmed.indexOf(':') === last) {
        const maybe = Number(trimmed.slice(last + 1))
        if (Number.isInteger(maybe) && maybe > 0) return trimmed
    }
    return `${trimmed}:${port}`
}

/** Mirrors backend resolveQwdttHostPeer: host address → public node address → subHost. */
export function resolveQwdttHostPeer(input: {
    hostAddress: string | null | undefined
    hostPort: number | null | undefined
    listenAddr: string
    nodeAddress: string | null | undefined
    subHost: string | null | undefined
}): null | { peer: string; source: TQwdttPeerSource } {
    const port = input.hostPort && input.hostPort > 0 ? input.hostPort : dtlsPort(input.listenAddr)
    const hostAddress = (input.hostAddress ?? '').trim()
    if (hostAddress) {
        return isPrivateOrLocalPeerHost(hostAddress)
            ? null
            : { peer: withPort(hostAddress, port), source: 'host' }
    }
    const nodeAddress = (input.nodeAddress ?? '').trim()
    if (nodeAddress && !isPrivateOrLocalPeerHost(nodeAddress)) {
        return { peer: withPort(nodeAddress, port), source: 'node' }
    }
    const subHost = (input.subHost ?? '').trim()
    if (subHost && !isPrivateOrLocalPeerHost(subHost)) {
        return { peer: withPort(subHost, port), source: 'subHost' }
    }
    return null
}

export type TAwgEndpointSource = 'host' | 'instance' | 'node'

/** Mirrors backend awgHostPort: adds the port unless one is already present. */
export function awgHostPort(endpoint: string, port: number): string {
    const trimmed = endpoint.trim()
    if (!trimmed) return ''
    if (trimmed.startsWith('[')) {
        const end = trimmed.indexOf(']')
        if (end > 0 && /^:\d+$/.test(trimmed.slice(end + 1))) return trimmed
        return `${trimmed.slice(0, end > 0 ? end + 1 : undefined)}:${port}`
    }
    const colons = (trimmed.match(/:/g) ?? []).length
    if (colons === 1) {
        const [, maybePort] = trimmed.split(':')
        if (/^\d+$/.test(maybePort) && Number(maybePort) > 0) return trimmed
    }
    if (colons > 1) return `[${trimmed}]:${port}`
    return `${trimmed}:${port}`
}

/**
 * Mirrors backend resolveAwgHostEndpoint: host address → instance endpoint →
 * public node address. A private or local address is never used.
 */
export function resolveAwgHostEndpoint(input: {
    hostAddress: string | null | undefined
    hostPort: number | null | undefined
    instanceEndpoint: string | null | undefined
    listenPort: number
    nodeAddress: string | null | undefined
}): null | { endpoint: string; source: TAwgEndpointSource } {
    const port = input.hostPort && input.hostPort > 0 ? input.hostPort : input.listenPort
    const hostAddress = (input.hostAddress ?? '').trim()
    if (hostAddress) {
        const endpoint = awgHostPort(hostAddress, port)
        return endpoint && !isPrivateOrLocalPeerHost(endpoint) ? { endpoint, source: 'host' } : null
    }
    const instanceEndpoint = (input.instanceEndpoint ?? '').trim()
    if (instanceEndpoint) {
        const endpoint = awgHostPort(instanceEndpoint, input.listenPort)
        if (endpoint && !isPrivateOrLocalPeerHost(endpoint)) {
            return { endpoint, source: 'instance' }
        }
    }
    const nodeAddress = (input.nodeAddress ?? '').trim()
    if (nodeAddress && !isPrivateOrLocalPeerHost(nodeAddress)) {
        const endpoint = awgHostPort(nodeAddress, input.listenPort)
        if (endpoint && !isPrivateOrLocalPeerHost(endpoint)) {
            return { endpoint, source: 'node' }
        }
    }
    return null
}

export type TAnytlsServerSource = 'host' | 'instance' | 'node'

/**
 * Mirrors backend AnytlsService.resolveServer: the first public value of host
 * address → instance endpoint → node address. The port is the host port, else
 * the instance listen port. Returns null when nothing public is left.
 */
export function resolveAnytlsHostServer(input: {
    hostAddress: string | null | undefined
    hostPort: number | null | undefined
    instanceEndpoint: string | null | undefined
    listenPort: number
    nodeAddress: string | null | undefined
}): null | { port: number; server: string; source: TAnytlsServerSource } {
    const port = input.hostPort && input.hostPort > 0 ? input.hostPort : input.listenPort
    const candidates: [TAnytlsServerSource, string][] = [
        ['host', (input.hostAddress ?? '').trim()],
        ['instance', (input.instanceEndpoint ?? '').trim()],
        ['node', (input.nodeAddress ?? '').trim()]
    ]
    for (const [source, value] of candidates) {
        if (value && !isPrivateOrLocalPeerHost(value)) {
            return { port, server: value, source }
        }
    }
    return null
}
