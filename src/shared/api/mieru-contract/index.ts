import { z } from 'zod'

/**
 * Remnawave-X mieru admin API. Mirrors backend-X
 * libs/contract/{models/mieru.schema.ts,commands/mieru}. mieru is served by the
 * official mita binary, run by node-X as its own sidecar. Passwords never
 * appear in these responses, except in a user's own mierus:// links.
 */

const ROOT = '/api'

export const MIERU_TRANSPORT_VALUES = ['TCP', 'UDP'] as const
export type TMieruTransport = (typeof MIERU_TRANSPORT_VALUES)[number]

/** Client-side multiplexing levels carried in mierus:// links ('' = client default). */
export const MIERU_MULTIPLEXING_VALUES = [
    '',
    'MULTIPLEXING_OFF',
    'MULTIPLEXING_LOW',
    'MULTIPLEXING_MIDDLE',
    'MULTIPLEXING_HIGH'
] as const
export type TMieruMultiplexing = (typeof MIERU_MULTIPLEXING_VALUES)[number]

/** Default listen port. 443 stays with Xray and is rejected by the backend. */
export const MIERU_DEFAULT_PORT = 56011

export const MieruSettingsSchema = z.object({
    enabled: z.boolean(),
    remark: z.string(),
    defaultListenPort: z.number().int(),
    defaultTransport: z.enum(MIERU_TRANSPORT_VALUES),
    multiplexing: z.enum(MIERU_MULTIPLEXING_VALUES),
    mtu: z.number().int().nullable(),
    userHintIsMandatory: z.boolean()
})

export const MieruInstanceSchema = z.object({
    uuid: z.uuid(),
    nodeUuid: z.uuid(),
    nodeName: z.string(),
    nodeAddress: z.string(),
    listen: z.string(),
    listenPort: z.number().int(),
    transport: z.enum(MIERU_TRANSPORT_VALUES),
    trafficPatternSeed: z.number().int().nullable(),
    trafficPatternUnlockAll: z.boolean(),
    endpoint: z.string(),
    users: z.number().int()
})
export type TMieruInstance = z.infer<typeof MieruInstanceSchema>

export const MieruStatusSchema = z.object({
    instances: z.number().int(),
    users: z.number().int(),
    egress: z.literal('direct')
})

export const MieruViewSchema = z.object({
    config: MieruSettingsSchema,
    status: MieruStatusSchema,
    instances: z.array(MieruInstanceSchema)
})
export type TMieruView = z.infer<typeof MieruViewSchema>

export const MieruUserSchema = z.object({
    userId: z.number().int(),
    username: z.string(),
    enabled: z.boolean(),
    grantedManually: z.boolean(),
    name: z.string(),
    hasPassword: z.boolean()
})
export type TMieruUser = z.infer<typeof MieruUserSchema>

export const MieruUserLinkSchema = z.object({
    remark: z.string(),
    server: z.string(),
    port: z.number().int(),
    uri: z.string()
})
export type TMieruUserLink = z.infer<typeof MieruUserLinkSchema>

export const MieruNodeStatusSchema = z.object({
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
    listenPort: z.number().int().optional(),
    transport: z.enum(MIERU_TRANSPORT_VALUES).optional(),
    users: z.number().int().optional(),
    error: z.string().optional(),
    lastExit: z.string().optional()
})
export type TMieruNodeStatus = z.infer<typeof MieruNodeStatusSchema>

const OkSchema = z.object({ response: z.object({ ok: z.boolean() }) })

export namespace GetMieruCommand {
    export const url = `${ROOT}/mieru/`
    export const TSQ_url = url
    export const ResponseSchema = z.object({ response: MieruViewSchema })
}

export namespace UpdateMieruCommand {
    export const url = `${ROOT}/mieru/`
    export const TSQ_url = url
    export const endpointDetails = { REQUEST_METHOD: 'patch' as const }
    export const RequestBodySchema = z.object({
        enabled: z.boolean().optional(),
        remark: z.string().max(100).optional(),
        defaultListenPort: z.number().int().min(1).max(65535).optional(),
        defaultTransport: z.enum(MIERU_TRANSPORT_VALUES).optional(),
        multiplexing: z.enum(MIERU_MULTIPLEXING_VALUES).optional(),
        mtu: z.number().int().min(1280).max(1500).nullable().optional(),
        userHintIsMandatory: z.boolean().optional(),
        syncNodes: z.boolean().optional()
    })
    export type RequestBody = z.infer<typeof RequestBodySchema>
    export const ResponseSchema = z.object({ response: MieruViewSchema })
}

export namespace UpsertMieruInstanceCommand {
    export const url = `${ROOT}/mieru/instances`
    export const TSQ_url = url
    export const endpointDetails = { REQUEST_METHOD: 'put' as const }
    export const RequestBodySchema = z.object({
        nodeUuid: z.uuid(),
        listen: z.string().optional(),
        listenPort: z.number().int().min(1).max(65535).optional(),
        transport: z.enum(MIERU_TRANSPORT_VALUES).optional(),
        trafficPatternSeed: z.number().int().min(-2147483648).max(2147483647).nullable().optional(),
        trafficPatternUnlockAll: z.boolean().optional(),
        endpoint: z.string().optional(),
        syncNode: z.boolean().optional()
    })
    export type RequestBody = z.infer<typeof RequestBodySchema>
    export const ResponseSchema = z.object({ response: MieruInstanceSchema })
}

export namespace DeleteMieruInstanceCommand {
    export const url = `${ROOT}/mieru/instances`
    export const TSQ_url = `${ROOT}/mieru/instances/:nodeUuid`
    export const endpointDetails = { REQUEST_METHOD: 'delete' as const }
    export const RequestParamSchema = z.object({ nodeUuid: z.uuid() })
    export const ResponseSchema = OkSchema
}

export namespace GetMieruUsersCommand {
    export const url = `${ROOT}/mieru/users`
    export const TSQ_url = url
    export const ResponseSchema = z.object({ response: z.array(MieruUserSchema) })
}

export namespace UpsertMieruUserCommand {
    export const url = `${ROOT}/mieru/users`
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
        response: MieruUserSchema.extend({ links: z.array(MieruUserLinkSchema).optional() })
    })
}

export namespace DeleteMieruUserCommand {
    export const url = `${ROOT}/mieru/users`
    export const TSQ_url = `${ROOT}/mieru/users/:userId`
    export const endpointDetails = { REQUEST_METHOD: 'delete' as const }
    export const RequestParamSchema = z.object({ userId: z.string() })
    export const ResponseSchema = OkSchema
}

export namespace GetMieruUserLinkCommand {
    export const TSQ_url = `${ROOT}/mieru/users/:userId/link`
    export const RequestParamSchema = z.object({ userId: z.string() })
    export const ResponseSchema = z.object({
        response: z.object({ links: z.array(MieruUserLinkSchema) })
    })
}

export namespace RestartMieruCommand {
    export const url = `${ROOT}/mieru/restart`
    export const TSQ_url = url
    export const endpointDetails = { REQUEST_METHOD: 'post' as const }
    export const ResponseSchema = z.object({
        response: MieruViewSchema.extend({ nodes: z.array(MieruNodeStatusSchema) })
    })
}

export namespace GetMieruNodeStatusCommand {
    export const url = `${ROOT}/mieru/nodes/status`
    export const TSQ_url = url
    export const ResponseSchema = z.object({ response: z.array(MieruNodeStatusSchema) })
}

export namespace GetMieruSubscriptionPreviewCommand {
    export const url = `${ROOT}/mieru/subscription`
    export const TSQ_url = url
    export const ResponseSchema = z.object({ response: z.object({ document: z.string() }) })
}

/** Client-side mirror of the backend rule: 443 belongs to Xray. */
export function mieruPortError(port: number | undefined): 'range' | 'xray' | null {
    if (port === undefined) return null
    if (!Number.isInteger(port) || port < 1 || port > 65535) return 'range'
    if (port === 443) return 'xray'
    return null
}
