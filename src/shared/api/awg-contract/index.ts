import { z } from 'zod'

/**
 * Remnawave-X AmneziaWG (AWG) admin API. Mirrors backend-X
 * libs/contract/{models/awg.schema.ts,commands/awg} (PR #7). Server and client
 * private keys never appear here, except in the per-user link response, which
 * is that user's own client config.
 */

const ROOT = '/api'

export const AWG_VERSION_VALUES = ['1.0', '1.5', '2.0', '2.5', '3.0', '3.1'] as const
export type TAwgVersion = (typeof AWG_VERSION_VALUES)[number]
export const AWG_DEFAULT_VERSION: TAwgVersion = '2.0'
export const AWG_DEFAULT_PORT = 51820

export const AwgObfuscationSchema = z.object({
    jc: z.number().int(),
    jmin: z.number().int(),
    jmax: z.number().int(),
    s1: z.number().int(),
    s2: z.number().int(),
    s3: z.number().int(),
    s4: z.number().int(),
    h1: z.string(),
    h2: z.string(),
    h3: z.string(),
    h4: z.string(),
    i1: z.string(),
    i2: z.string(),
    i3: z.string(),
    i4: z.string(),
    i5: z.string(),
    headerProtectionKey: z.string(),
    contentPaddingAddition: z.string(),
    rekeyAfterTime: z.string(),
    rekeyTimeout: z.string(),
    rejectAfterTime: z.string(),
    keepaliveTimeout: z.string(),
    maxHandshakeAttempts: z.string(),
    randomTrailers: z.boolean(),
    disableCookies: z.boolean()
})
export type TAwgObfuscation = z.infer<typeof AwgObfuscationSchema>

export const AwgSettingsSchema = z.object({
    enabled: z.boolean(),
    remark: z.string(),
    defaultVersion: z.string(),
    dns: z.string(),
    keepalive: z.number().int(),
    allowedIps: z.string(),
    mtu: z.number().int()
})

export const AwgInstanceSchema = z.object({
    uuid: z.uuid(),
    nodeUuid: z.uuid(),
    nodeName: z.string(),
    nodeAddress: z.string(),
    listenPort: z.number().int(),
    subnet: z.string(),
    serverAddress: z.string(),
    publicKey: z.string(),
    mtu: z.number().int(),
    effectiveMtu: z.number().int(),
    dns: z.string(),
    keepalive: z.number().int(),
    allowedIps: z.string(),
    endpoint: z.string(),
    version: z.string(),
    obfuscation: AwgObfuscationSchema,
    peers: z.number().int()
})
export type TAwgInstance = z.infer<typeof AwgInstanceSchema>

export const AwgStatusSchema = z.object({
    instances: z.number().int(),
    peers: z.number().int(),
    egress: z.literal('sidecar-nat')
})

export const AwgViewSchema = z.object({
    config: AwgSettingsSchema,
    status: AwgStatusSchema,
    instances: z.array(AwgInstanceSchema),
    versions: z.array(z.string())
})
export type TAwgView = z.infer<typeof AwgViewSchema>

export const AwgUserPeerSchema = z.object({
    instanceUuid: z.uuid(),
    nodeUuid: z.uuid(),
    nodeName: z.string(),
    address: z.string(),
    publicKey: z.string(),
    enabled: z.boolean(),
    bound: z.boolean(),
    reportedRxBytes: z.number().int(),
    reportedTxBytes: z.number().int()
})

export const AwgUserAccessSchema = z.object({
    userId: z.number().int(),
    username: z.string(),
    shortUuid: z.string(),
    enabled: z.boolean(),
    grantedManually: z.boolean(),
    status: z.string(),
    peers: z.array(AwgUserPeerSchema),
    reportedUpBytes: z.number().int(),
    reportedDownBytes: z.number().int()
})
export type TAwgUserAccess = z.infer<typeof AwgUserAccessSchema>

export const AwgClientConfigSchema = z.object({
    hostUuid: z.string(),
    remark: z.string(),
    nodeUuid: z.uuid(),
    endpoint: z.string(),
    filename: z.string(),
    conf: z.string(),
    vpn: z.string()
})
export type TAwgClientConfig = z.infer<typeof AwgClientConfigSchema>

export const AwgNodeStatusSchema = z.object({
    nodeUuid: z.uuid(),
    nodeName: z.string(),
    supported: z.boolean().optional(),
    enabled: z.boolean().optional(),
    running: z.boolean().optional(),
    iface: z.string().optional(),
    peers: z.number().int().optional(),
    online: z.number().int().optional(),
    version: z.string().optional(),
    egress: z.string().optional(),
    error: z.string().optional(),
    lastExit: z.string().optional(),
    unreachable: z.boolean().optional()
})
export type TAwgNodeStatus = z.infer<typeof AwgNodeStatusSchema>

const OkSchema = z.object({ response: z.object({ ok: z.boolean() }) })

export namespace GetAwgCommand {
    export const url = `${ROOT}/awg/`
    export const TSQ_url = url
    export const ResponseSchema = z.object({ response: AwgViewSchema })
    export type Response = z.infer<typeof ResponseSchema>
}

export namespace UpdateAwgCommand {
    export const url = `${ROOT}/awg/`
    export const TSQ_url = url
    export const endpointDetails = { REQUEST_METHOD: 'patch' as const }
    export const RequestBodySchema = z.object({
        enabled: z.boolean().optional(),
        remark: z.string().max(100).optional(),
        defaultVersion: z.enum(AWG_VERSION_VALUES).optional(),
        dns: z.string().optional(),
        keepalive: z.number().int().min(0).max(3600).optional(),
        allowedIps: z.string().optional(),
        mtu: z.number().int().min(0).max(1500).optional(),
        syncNodes: z.boolean().optional()
    })
    export const ResponseSchema = z.object({ response: AwgViewSchema })
}

export namespace GetAwgInstancesCommand {
    export const url = `${ROOT}/awg/instances`
    export const TSQ_url = url
    export const ResponseSchema = z.object({ response: z.array(AwgInstanceSchema) })
}

export namespace UpsertAwgInstanceCommand {
    export const url = `${ROOT}/awg/instances`
    export const TSQ_url = url
    export const endpointDetails = { REQUEST_METHOD: 'put' as const }
    export const RequestBodySchema = z.object({
        nodeUuid: z.uuid(),
        listenPort: z.number().int().min(1).max(65535).optional(),
        subnet: z.string().optional(),
        mtu: z.number().int().min(0).max(1500).optional(),
        dns: z.string().optional(),
        keepalive: z.number().int().min(0).max(3600).optional(),
        allowedIps: z.string().optional(),
        endpoint: z.string().max(255).optional(),
        version: z.enum(AWG_VERSION_VALUES).optional(),
        obfuscation: AwgObfuscationSchema.partial().optional(),
        regenerateObfuscation: z.boolean().optional(),
        regenerateKeys: z.boolean().optional(),
        syncNodes: z.boolean().optional()
    })
    export type RequestBody = z.infer<typeof RequestBodySchema>
    export const ResponseSchema = z.object({ response: AwgInstanceSchema })
}

export namespace DeleteAwgInstanceCommand {
    export const url = `${ROOT}/awg/instances`
    export const TSQ_url = `${ROOT}/awg/instances/:nodeUuid`
    export const endpointDetails = { REQUEST_METHOD: 'delete' as const }
    export const RequestParamSchema = z.object({ nodeUuid: z.uuid() })
    export const ResponseSchema = OkSchema
}

export namespace GenerateAwgObfuscationCommand {
    export const url = `${ROOT}/awg/obfuscation/generate`
    export const TSQ_url = url
    export const endpointDetails = { REQUEST_METHOD: 'post' as const }
    export const RequestBodySchema = z.object({ version: z.enum(AWG_VERSION_VALUES) })
    export const ResponseSchema = z.object({ response: AwgObfuscationSchema })
}

export namespace GetAwgUsersCommand {
    export const url = `${ROOT}/awg/users`
    export const TSQ_url = url
    export const ResponseSchema = z.object({ response: z.array(AwgUserAccessSchema) })
}

export namespace UpsertAwgUserCommand {
    export const url = `${ROOT}/awg/users`
    export const TSQ_url = url
    export const endpointDetails = { REQUEST_METHOD: 'put' as const }
    export const RequestBodySchema = z.object({
        userId: z.number().int().optional(),
        username: z.string().optional(),
        enabled: z.boolean().optional(),
        rotateKeys: z.boolean().optional()
    })
    export const ResponseSchema = z.object({ response: AwgUserAccessSchema })
}

export namespace DeleteAwgUserCommand {
    export const url = `${ROOT}/awg/users`
    export const TSQ_url = `${ROOT}/awg/users/:userId`
    export const endpointDetails = { REQUEST_METHOD: 'delete' as const }
    export const RequestParamSchema = z.object({ userId: z.string() })
    export const ResponseSchema = OkSchema
}

export namespace GetAwgUserLinkCommand {
    export const TSQ_url = `${ROOT}/awg/users/:userId/link`
    export const RequestParamSchema = z.object({ userId: z.string() })
    export const ResponseSchema = z.object({
        response: z.object({
            link: z.string(),
            configs: z.array(AwgClientConfigSchema)
        })
    })
}

export namespace RestartAwgCommand {
    export const url = `${ROOT}/awg/restart`
    export const TSQ_url = url
    export const endpointDetails = { REQUEST_METHOD: 'post' as const }
    export const ResponseSchema = z.object({
        response: AwgViewSchema.extend({ nodes: z.array(AwgNodeStatusSchema) })
    })
}

export namespace GetAwgNodeStatusCommand {
    export const url = `${ROOT}/awg/nodes/status`
    export const TSQ_url = url
    export const ResponseSchema = z.object({ response: z.array(AwgNodeStatusSchema) })
}

export namespace GetAwgSubscriptionPreviewCommand {
    export const url = `${ROOT}/awg/subscription`
    export const TSQ_url = url
    export const ResponseSchema = z.object({ response: z.object({ document: z.string() }) })
}

export interface IAwgFieldSet {
    cps: boolean
    hRange: boolean
    protection: boolean
    s34: boolean
    trailersCookie: boolean
}

/** Which obfuscation fields a version uses. Mirrors backend awgFields (3s-ui wgserver/version.go). */
export function awgFields(version: string): IAwgFieldSet {
    const level = { '1.0': 0, '1.5': 1, '2.0': 2, '2.5': 2, '3.0': 3, '3.1': 4 }[version] ?? 2
    return {
        cps: level >= 1,
        s34: level >= 2,
        hRange: level >= 2 && level < 3,
        protection: level >= 3,
        trailersCookie: level >= 4
    }
}
