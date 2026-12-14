import { z } from 'zod'

/**
 * Remnawave-X AnyTLS admin API. Mirrors backend-X
 * libs/contract/{models/anytls.schema.ts,commands/anytls}. AnyTLS is served by
 * the shared official sing-box sidecar on node-X (one process; mieru and naive
 * will be extra inbounds there later). Passwords and private keys never appear
 * in these responses, except in a user's own anytls:// links.
 */

const ROOT = '/api'

export const ANYTLS_CERT_SOURCE_VALUES = ['auto', 'self-signed', 'pem', 'files'] as const
export type TAnytlsCertSource = (typeof ANYTLS_CERT_SOURCE_VALUES)[number]
/** Default listen port. 443 stays with Xray and is rejected by the backend. */
export const ANYTLS_DEFAULT_PORT = 56010
export const ANYTLS_DEFAULT_ALPN = 'h2,http/1.1'

export const AnytlsSettingsSchema = z.object({
    enabled: z.boolean(),
    remark: z.string(),
    defaultListenPort: z.number().int(),
    paddingScheme: z.string(),
    defaultSni: z.string(),
    defaultAlpn: z.string(),
    defaultInsecure: z.boolean(),
    hasDefaultCertificate: z.boolean()
})

export const AnytlsInstanceSchema = z.object({
    uuid: z.uuid(),
    nodeUuid: z.uuid(),
    nodeName: z.string(),
    nodeAddress: z.string(),
    listen: z.string(),
    listenPort: z.number().int(),
    sni: z.string(),
    alpn: z.string(),
    insecure: z.boolean(),
    certSource: z.enum(ANYTLS_CERT_SOURCE_VALUES),
    hasCertificate: z.boolean(),
    certificatePath: z.string(),
    keyPath: z.string(),
    // certSource=auto: certificate domain node-X reported (link SNI when SNI is empty)
    autoCertDomain: z.string().optional(),
    paddingScheme: z.string(),
    endpoint: z.string(),
    users: z.number().int()
})
export type TAnytlsInstance = z.infer<typeof AnytlsInstanceSchema>

export const AnytlsStatusSchema = z.object({
    instances: z.number().int(),
    users: z.number().int(),
    egress: z.literal('direct')
})

export const AnytlsViewSchema = z.object({
    config: AnytlsSettingsSchema,
    status: AnytlsStatusSchema,
    instances: z.array(AnytlsInstanceSchema)
})
export type TAnytlsView = z.infer<typeof AnytlsViewSchema>

export const AnytlsUserSchema = z.object({
    userId: z.number().int(),
    username: z.string(),
    enabled: z.boolean(),
    grantedManually: z.boolean(),
    name: z.string(),
    hasPassword: z.boolean()
})
export type TAnytlsUser = z.infer<typeof AnytlsUserSchema>

export const AnytlsUserLinkSchema = z.object({
    remark: z.string(),
    server: z.string(),
    port: z.number().int(),
    uri: z.string()
})
export type TAnytlsUserLink = z.infer<typeof AnytlsUserLinkSchema>

export const AnytlsCertificateStatusSchema = z.object({
    source: z.literal('auto'),
    certificatePath: z.string(),
    keyPath: z.string(),
    domain: z.string(),
    wildcard: z.boolean(),
    notAfter: z.string(),
    subject: z.string(),
    issuer: z.string()
})
export type TAnytlsCertificateStatus = z.infer<typeof AnytlsCertificateStatusSchema>

export const AnytlsNodeStatusSchema = z.object({
    nodeUuid: z.uuid(),
    nodeName: z.string(),
    unreachable: z.boolean().optional(),
    supported: z.boolean().optional(),
    enabled: z.boolean().optional(),
    running: z.boolean().optional(),
    pid: z.number().int().optional(),
    uptime: z.number().int().optional(),
    binary: z.string().optional(),
    binaryFound: z.boolean().optional(),
    version: z.string().optional(),
    egress: z.literal('direct').optional(),
    inbounds: z
        .object({
            anytls: z
                .object({
                    listenPort: z.number().int(),
                    users: z.number().int(),
                    tls: z.boolean(),
                    // certSource=auto: the certificate node-X found on the node
                    certificate: AnytlsCertificateStatusSchema.optional(),
                    error: z.string().optional()
                })
                .optional()
        })
        .optional(),
    error: z.string().optional(),
    lastExit: z.string().optional()
})
export type TAnytlsNodeStatus = z.infer<typeof AnytlsNodeStatusSchema>

const OkSchema = z.object({ response: z.object({ ok: z.boolean() }) })

export namespace GetAnytlsCommand {
    export const url = `${ROOT}/anytls/`
    export const TSQ_url = url
    export const ResponseSchema = z.object({ response: AnytlsViewSchema })
}

export namespace UpdateAnytlsCommand {
    export const url = `${ROOT}/anytls/`
    export const TSQ_url = url
    export const endpointDetails = { REQUEST_METHOD: 'patch' as const }
    export const RequestBodySchema = z.object({
        enabled: z.boolean().optional(),
        remark: z.string().max(100).optional(),
        defaultListenPort: z.number().int().min(1).max(65535).optional(),
        paddingScheme: z.string().optional(),
        defaultSni: z.string().optional(),
        defaultAlpn: z.string().optional(),
        defaultInsecure: z.boolean().optional(),
        certSource: z.enum(ANYTLS_CERT_SOURCE_VALUES).optional(),
        defaultCertificatePem: z.string().optional(),
        defaultKeyPem: z.string().optional(),
        syncNodes: z.boolean().optional()
    })
    export type RequestBody = z.infer<typeof RequestBodySchema>
    export const ResponseSchema = z.object({ response: AnytlsViewSchema })
}

export namespace UpsertAnytlsInstanceCommand {
    export const url = `${ROOT}/anytls/instances`
    export const TSQ_url = url
    export const endpointDetails = { REQUEST_METHOD: 'put' as const }
    export const RequestBodySchema = z.object({
        nodeUuid: z.uuid(),
        listen: z.string().optional(),
        listenPort: z.number().int().min(1).max(65535).optional(),
        sni: z.string().optional(),
        alpn: z.string().optional(),
        insecure: z.boolean().optional(),
        certSource: z.enum(ANYTLS_CERT_SOURCE_VALUES).optional(),
        certificatePem: z.string().optional(),
        keyPem: z.string().optional(),
        certificatePath: z.string().optional(),
        keyPath: z.string().optional(),
        paddingScheme: z.string().optional(),
        endpoint: z.string().optional(),
        syncNode: z.boolean().optional()
    })
    export type RequestBody = z.infer<typeof RequestBodySchema>
    export const ResponseSchema = z.object({ response: AnytlsInstanceSchema })
}

export namespace DeleteAnytlsInstanceCommand {
    export const url = `${ROOT}/anytls/instances`
    export const TSQ_url = `${ROOT}/anytls/instances/:nodeUuid`
    export const endpointDetails = { REQUEST_METHOD: 'delete' as const }
    export const RequestParamSchema = z.object({ nodeUuid: z.uuid() })
    export const ResponseSchema = OkSchema
}

export namespace GetAnytlsUsersCommand {
    export const url = `${ROOT}/anytls/users`
    export const TSQ_url = url
    export const ResponseSchema = z.object({ response: z.array(AnytlsUserSchema) })
}

export namespace UpsertAnytlsUserCommand {
    export const url = `${ROOT}/anytls/users`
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
        response: AnytlsUserSchema.extend({ links: z.array(AnytlsUserLinkSchema).optional() })
    })
}

export namespace DeleteAnytlsUserCommand {
    export const url = `${ROOT}/anytls/users`
    export const TSQ_url = `${ROOT}/anytls/users/:userId`
    export const endpointDetails = { REQUEST_METHOD: 'delete' as const }
    export const RequestParamSchema = z.object({ userId: z.string() })
    export const ResponseSchema = OkSchema
}

export namespace GetAnytlsUserLinkCommand {
    export const TSQ_url = `${ROOT}/anytls/users/:userId/link`
    export const RequestParamSchema = z.object({ userId: z.string() })
    export const ResponseSchema = z.object({
        response: z.object({ links: z.array(AnytlsUserLinkSchema) })
    })
}

export namespace RestartAnytlsCommand {
    export const url = `${ROOT}/anytls/restart`
    export const TSQ_url = url
    export const endpointDetails = { REQUEST_METHOD: 'post' as const }
    export const ResponseSchema = z.object({
        response: AnytlsViewSchema.extend({ nodes: z.array(AnytlsNodeStatusSchema) })
    })
}

export namespace GetAnytlsNodeStatusCommand {
    export const url = `${ROOT}/anytls/nodes/status`
    export const TSQ_url = url
    export const ResponseSchema = z.object({ response: z.array(AnytlsNodeStatusSchema) })
}

export namespace GetAnytlsSubscriptionPreviewCommand {
    export const url = `${ROOT}/anytls/subscription`
    export const TSQ_url = url
    export const ResponseSchema = z.object({ response: z.object({ document: z.string() }) })
}

/** Client-side mirror of the backend rule: 443 belongs to Xray. */
export function anytlsPortError(port: number | undefined): 'range' | 'xray' | null {
    if (port === undefined) return null
    if (!Number.isInteger(port) || port < 1 || port > 65535) return 'range'
    if (port === 443) return 'xray'
    return null
}
