import { z } from 'zod'

/**
 * Remnawave-X naive admin API. Mirrors backend-X /api/naive.
 * naive is a second inbound of the same official sing-box sidecar that serves AnyTLS.
 */

const ROOT = '/api'

export const NAIVE_CERT_SOURCE_VALUES = ['auto', 'self-signed', 'pem', 'files'] as const
export type TNaiveCertSource = (typeof NAIVE_CERT_SOURCE_VALUES)[number]
export const NAIVE_NETWORK_VALUES = ['tcp', 'udp', 'both'] as const
export type TNaiveNetwork = (typeof NAIVE_NETWORK_VALUES)[number]
export const NAIVE_QUIC_CC_VALUES = ['', 'bbr', 'cubic', 'reno'] as const
/** all = h2 + h3, h2 = naive+https (TCP), h3 = naive+quic (QUIC/UDP). */
export const NAIVE_LINK_SELECT_VALUES = ['all', 'h2', 'h3'] as const
export type TNaiveLinkSelect = (typeof NAIVE_LINK_SELECT_VALUES)[number]
/** Instance override of the legacy http2:// link: '' = inherit. */
export const NAIVE_LEGACY_LINK_VALUES = ['', 'on', 'off'] as const
export type TNaiveLegacyLink = (typeof NAIVE_LEGACY_LINK_VALUES)[number]

export const NAIVE_DEFAULT_PORT = 56012

export const NaiveSettingsSchema = z.object({
    enabled: z.boolean(),
    remark: z.string(),
    defaultListenPort: z.number().int(),
    defaultNetwork: z.string(),
    defaultQuicCongestionControl: z.string(),
    defaultSni: z.string(),
    defaultAlpn: z.string(),
    defaultInsecure: z.boolean(),
    hasDefaultCertificate: z.boolean(),
    defaultLinkSelect: z.string().optional(),
    defaultIncludeLegacyLink: z.boolean().optional()
})

export const NaiveInstanceSchema = z.object({
    uuid: z.uuid(),
    nodeUuid: z.uuid(),
    nodeName: z.string(),
    nodeAddress: z.string(),
    listen: z.string(),
    listenPort: z.number().int(),
    network: z.string(),
    quicCongestionControl: z.string(),
    sni: z.string(),
    alpn: z.string(),
    insecure: z.boolean(),
    certSource: z.enum(NAIVE_CERT_SOURCE_VALUES),
    hasCertificate: z.boolean(),
    certificatePath: z.string(),
    keyPath: z.string(),
    // certSource=auto: certificate domain node-X reported (link SNI when SNI is empty)
    autoCertDomain: z.string().optional(),
    endpoint: z.string(),
    users: z.number().int(),
    linkSelect: z.string().optional(),
    includeLegacyLink: z.string().optional()
})
export type TNaiveInstance = z.infer<typeof NaiveInstanceSchema>

export const NaiveStatusSchema = z.object({
    instances: z.number().int(),
    users: z.number().int(),
    egress: z.literal('direct')
})

export const NaiveViewSchema = z.object({
    config: NaiveSettingsSchema,
    status: NaiveStatusSchema,
    instances: z.array(NaiveInstanceSchema)
})
export type TNaiveView = z.infer<typeof NaiveViewSchema>

export const NaiveUserSchema = z.object({
    userId: z.number().int(),
    username: z.string(),
    enabled: z.boolean(),
    grantedManually: z.boolean(),
    name: z.string(),
    hasPassword: z.boolean()
})
export type TNaiveUser = z.infer<typeof NaiveUserSchema>

export const NaiveUserLinkSchema = z.object({
    remark: z.string(),
    server: z.string(),
    port: z.number().int(),
    uri: z.string()
})
export type TNaiveUserLink = z.infer<typeof NaiveUserLinkSchema>

export const NaiveNodeStatusSchema = z.object({
    nodeUuid: z.uuid(),
    nodeName: z.string(),
    unreachable: z.boolean().optional(),
    supported: z.boolean().optional(),
    enabled: z.boolean().optional(),
    running: z.boolean().optional(),
    error: z.string().optional()
})
export type TNaiveNodeStatus = z.infer<typeof NaiveNodeStatusSchema>

const OkSchema = z.object({ response: z.object({ ok: z.boolean() }) })

export namespace GetNaiveCommand {
    export const url = `${ROOT}/naive/`
    export const TSQ_url = url
    export const ResponseSchema = z.object({ response: NaiveViewSchema })
}

export namespace UpdateNaiveCommand {
    export const url = `${ROOT}/naive/`
    export const TSQ_url = url
    export const endpointDetails = { REQUEST_METHOD: 'patch' as const }
    export const RequestBodySchema = z.object({
        enabled: z.boolean().optional(),
        remark: z.string().max(100).optional(),
        defaultListenPort: z.number().int().min(1).max(65535).optional(),
        defaultNetwork: z.string().optional(),
        defaultQuicCongestionControl: z.string().optional(),
        defaultSni: z.string().optional(),
        defaultAlpn: z.string().optional(),
        defaultInsecure: z.boolean().optional(),
        defaultLinkSelect: z.enum(NAIVE_LINK_SELECT_VALUES).optional(),
        defaultIncludeLegacyLink: z.boolean().optional(),
        certSource: z.enum(NAIVE_CERT_SOURCE_VALUES).optional(),
        defaultCertificatePem: z.string().optional(),
        defaultKeyPem: z.string().optional(),
        syncNodes: z.boolean().optional()
    })
    export type RequestBody = z.infer<typeof RequestBodySchema>
    export const ResponseSchema = z.object({ response: NaiveViewSchema })
}

export namespace UpsertNaiveInstanceCommand {
    export const url = `${ROOT}/naive/instances`
    export const TSQ_url = url
    export const endpointDetails = { REQUEST_METHOD: 'put' as const }
    export const RequestBodySchema = z.object({
        nodeUuid: z.uuid(),
        listen: z.string().optional(),
        listenPort: z.number().int().min(1).max(65535).optional(),
        network: z.string().optional(),
        quicCongestionControl: z.string().optional(),
        sni: z.string().optional(),
        alpn: z.string().optional(),
        insecure: z.boolean().optional(),
        certSource: z.enum(NAIVE_CERT_SOURCE_VALUES).optional(),
        certificatePem: z.string().optional(),
        keyPem: z.string().optional(),
        certificatePath: z.string().optional(),
        keyPath: z.string().optional(),
        endpoint: z.string().optional(),
        linkSelect: z.enum(['', ...NAIVE_LINK_SELECT_VALUES]).optional(),
        includeLegacyLink: z.enum(NAIVE_LEGACY_LINK_VALUES).optional(),
        syncNode: z.boolean().optional()
    })
    export type RequestBody = z.infer<typeof RequestBodySchema>
    export const ResponseSchema = z.object({ response: NaiveInstanceSchema })
}

export namespace DeleteNaiveInstanceCommand {
    export const url = `${ROOT}/naive/instances`
    export const TSQ_url = `${ROOT}/naive/instances/:nodeUuid`
    export const endpointDetails = { REQUEST_METHOD: 'delete' as const }
    export const RequestParamSchema = z.object({ nodeUuid: z.uuid() })
    export const ResponseSchema = OkSchema
}

export namespace GetNaiveUsersCommand {
    export const url = `${ROOT}/naive/users`
    export const TSQ_url = url
    export const ResponseSchema = z.object({ response: z.array(NaiveUserSchema) })
}

export namespace UpsertNaiveUserCommand {
    export const url = `${ROOT}/naive/users`
    export const TSQ_url = url
    export const endpointDetails = { REQUEST_METHOD: 'put' as const }
    export const RequestBodySchema = z.object({
        userId: z.number().int().optional(),
        username: z.string().optional(),
        enabled: z.boolean().optional(),
        rotatePassword: z.boolean().optional(),
        syncNodes: z.boolean().optional()
    })
    export const ResponseSchema = z.object({
        response: NaiveUserSchema.extend({ links: z.array(NaiveUserLinkSchema).optional() })
    })
}

export namespace DeleteNaiveUserCommand {
    export const url = `${ROOT}/naive/users`
    export const TSQ_url = `${ROOT}/naive/users/:userId`
    export const endpointDetails = { REQUEST_METHOD: 'delete' as const }
    export const RequestParamSchema = z.object({ userId: z.string() })
    export const ResponseSchema = OkSchema
}

export namespace GetNaiveUserLinkCommand {
    export const TSQ_url = `${ROOT}/naive/users/:userId/link`
    export const RequestParamSchema = z.object({ userId: z.string() })
    export const ResponseSchema = z.object({
        response: z.object({ links: z.array(NaiveUserLinkSchema) })
    })
}

export namespace RestartNaiveCommand {
    export const url = `${ROOT}/naive/restart`
    export const TSQ_url = url
    export const endpointDetails = { REQUEST_METHOD: 'post' as const }
    export const ResponseSchema = z.object({
        response: NaiveViewSchema.extend({ nodes: z.array(NaiveNodeStatusSchema) })
    })
}

export namespace GetNaiveNodeStatusCommand {
    export const url = `${ROOT}/naive/nodes/status`
    export const TSQ_url = url
    export const ResponseSchema = z.object({ response: z.array(NaiveNodeStatusSchema) })
}

export function naivePortError(port: number | undefined): 'range' | 'xray' | null {
    if (port === undefined) return null
    if (!Number.isInteger(port) || port < 1 || port > 65535) return 'range'
    if (port === 443) return 'xray'
    return null
}

export function isNaiveLinkSelect(value: unknown): value is TNaiveLinkSelect {
    return (NAIVE_LINK_SELECT_VALUES as readonly unknown[]).includes(value)
}

/** True when the chosen modern link is not served by the network (h2 needs tcp, h3 needs udp). */
export function naiveLinkSelectConflicts(linkSelect: string, network: string): boolean {
    return (linkSelect === 'h2' && network === 'udp') || (linkSelect === 'h3' && network === 'tcp')
}
