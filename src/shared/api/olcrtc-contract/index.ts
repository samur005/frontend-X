import { z } from 'zod'

/**
 * Remnawave-X olcRTC admin API. Mirrors backend-X
 * libs/contract/{models/olcrtc.schema.ts,commands/olcrtc}. The VK organizer
 * token is only ever a transient request field (generate-room / server save);
 * the backend never stores or returns it.
 */

const ROOT = '/api'

export const OLCRTC_PROVIDER_VALUES = [
    'jitsi',
    'vkcalls',
    'salutejazz',
    'telemost',
    'mtslink',
    'wbstream',
    'max'
] as const
export type TOlcrtcProvider = (typeof OLCRTC_PROVIDER_VALUES)[number]

export const OLCRTC_TRANSPORT_VALUES = [
    'datachannel',
    'vp8channel',
    'seichannel',
    'videochannel'
] as const
export type TOlcrtcTransport = (typeof OLCRTC_TRANSPORT_VALUES)[number]

/** Same matrix as backend OLCRTC_PROVIDER_TRANSPORTS; the first entry is the default. */
export const OLCRTC_PROVIDER_TRANSPORTS: Record<TOlcrtcProvider, readonly TOlcrtcTransport[]> = {
    jitsi: ['datachannel', 'vp8channel', 'seichannel', 'videochannel'],
    telemost: ['vp8channel', 'videochannel'],
    wbstream: ['vp8channel', 'seichannel', 'videochannel', 'datachannel'],
    salutejazz: ['datachannel'],
    vkcalls: ['vp8channel'],
    mtslink: ['vp8channel'],
    max: ['datachannel']
}

export const OLCRTC_GENERATABLE_PROVIDERS: readonly TOlcrtcProvider[] = [
    'jitsi',
    'salutejazz',
    'vkcalls'
]

export const OLCRTC_PROVIDER_LABELS: Record<TOlcrtcProvider, string> = {
    jitsi: 'Jitsi Meet',
    vkcalls: 'VK Звонки',
    salutejazz: 'SaluteJazz',
    telemost: 'Яндекс Телемост',
    mtslink: 'МТС Линк',
    wbstream: 'WB Stream',
    max: 'MAX'
}

/** Room id hint per provider (olcrtc docs/uri.md). */
export const OLCRTC_ROOM_PLACEHOLDERS: Record<TOlcrtcProvider, string> = {
    jitsi: 'https://meet.example.org/room',
    vkcalls: 'https://vk.com/call/join/…',
    salutejazz: 'code:password',
    telemost: '12345678901234',
    mtslink: 'room id',
    wbstream: 'room id',
    max: 'room id'
}

export const OLCRTC_DEFAULT_STATS_PORT = 18970

export const OlcrtcTransportOptionsSchema = z.object({
    vp8: z
        .object({
            fps: z.number().int().positive().optional(),
            batchSize: z.number().int().positive().optional()
        })
        .optional(),
    sei: z
        .object({
            fps: z.number().int().positive().optional(),
            batchSize: z.number().int().positive().optional(),
            fragmentSize: z.number().int().positive().optional(),
            ackTimeoutMs: z.number().int().positive().optional()
        })
        .optional(),
    video: z
        .object({
            width: z.number().int().positive().optional(),
            height: z.number().int().positive().optional(),
            fps: z.number().int().positive().optional(),
            codec: z.enum(['qrcode', 'tile']).optional(),
            qrSize: z.number().int().positive().optional(),
            qrRecovery: z.enum(['low', 'medium', 'high', 'highest']).optional(),
            tileModule: z.number().int().positive().optional(),
            tileRs: z.number().int().positive().optional()
        })
        .optional()
})
export type TOlcrtcTransportOptions = z.infer<typeof OlcrtcTransportOptionsSchema>

export const OlcrtcSettingsSchema = z.object({
    enabled: z.boolean(),
    remark: z.string(),
    defaultProvider: z.enum(OLCRTC_PROVIDER_VALUES),
    defaultTransport: z.string(),
    autoGenerateRooms: z.boolean(),
    defaultJitsiInstance: z.string(),
    dns: z.string(),
    maxSessionDuration: z.string()
})
export type TOlcrtcSettings = z.infer<typeof OlcrtcSettingsSchema>

export const OlcrtcServerSchema = z.object({
    uuid: z.uuid(),
    nodeUuid: z.uuid(),
    nodeName: z.string(),
    nodeAddress: z.string(),
    isNodeDisabled: z.boolean(),
    enabled: z.boolean(),
    provider: z.enum(OLCRTC_PROVIDER_VALUES),
    transport: z.string(),
    effectiveTransport: z.string(),
    roomId: z.string(),
    autoGenerateRoom: z.boolean(),
    jitsiInstance: z.string(),
    hasAuthToken: z.boolean(),
    dns: z.string(),
    maxSessionDuration: z.string(),
    dtlsProfile: z.string(),
    statsPort: z.number().int(),
    transportOptions: OlcrtcTransportOptionsSchema,
    debug: z.boolean(),
    createdAt: z.coerce.date(),
    updatedAt: z.coerce.date()
})
export type TOlcrtcServer = z.infer<typeof OlcrtcServerSchema>

export const OlcrtcViewSchema = z.object({
    settings: OlcrtcSettingsSchema,
    servers: z.array(OlcrtcServerSchema),
    providers: z.array(
        z.object({
            provider: z.enum(OLCRTC_PROVIDER_VALUES),
            transports: z.array(z.enum(OLCRTC_TRANSPORT_VALUES)),
            defaultTransport: z.enum(OLCRTC_TRANSPORT_VALUES),
            canGenerateRoom: z.boolean()
        })
    ),
    stats: z.object({
        servers: z.number().int(),
        keys: z.number().int(),
        activeKeys: z.number().int()
    })
})
export type TOlcrtcView = z.infer<typeof OlcrtcViewSchema>

export const OlcrtcServerStatusSchema = z.object({
    serverUuid: z.uuid(),
    nodeUuid: z.uuid(),
    nodeName: z.string(),
    unreachable: z.boolean(),
    supported: z.boolean().optional(),
    enabled: z.boolean().optional(),
    running: z.boolean().optional(),
    uptime: z.number().optional(),
    binaryFound: z.boolean().optional(),
    version: z.string().optional(),
    provider: z.string().optional(),
    transport: z.string().optional(),
    roomId: z.string().optional(),
    roomGenerated: z.boolean().optional(),
    link: z.string().optional(),
    keys: z.number().int().optional(),
    egress: z.string().optional(),
    error: z.string().optional(),
    lastExit: z.string().optional(),
    logs: z.array(z.string()).optional()
})
export type TOlcrtcServerStatus = z.infer<typeof OlcrtcServerStatusSchema>

export const OlcrtcUserSchema = z.object({
    userId: z.number().int(),
    username: z.string(),
    shortUuid: z.string(),
    status: z.string(),
    enabled: z.boolean(),
    key: z.string(),
    keyId: z.string(),
    reportedUpBytes: z.number().int(),
    reportedDownBytes: z.number().int()
})
export type TOlcrtcUser = z.infer<typeof OlcrtcUserSchema>

export const OlcrtcUserLinkSchema = z.object({
    serverUuid: z.uuid(),
    hostUuid: z.string(),
    nodeUuid: z.uuid(),
    remark: z.string(),
    provider: z.string(),
    transport: z.string(),
    roomId: z.string(),
    uri: z.string()
})
export type TOlcrtcUserLink = z.infer<typeof OlcrtcUserLinkSchema>

const TransportInputSchema = z.union([z.enum(OLCRTC_TRANSPORT_VALUES), z.literal('')])

export namespace GetOlcrtcCommand {
    export const url = `${ROOT}/olcrtc/`
    export const TSQ_url = url
    export const ResponseSchema = z.object({ response: OlcrtcViewSchema })
    export type Response = z.infer<typeof ResponseSchema>
}

export namespace UpdateOlcrtcCommand {
    export const url = `${ROOT}/olcrtc/`
    export const TSQ_url = url
    export const endpointDetails = { REQUEST_METHOD: 'patch' as const }
    export const RequestBodySchema = z.object({
        enabled: z.boolean().optional(),
        remark: z.string().max(80).optional(),
        defaultProvider: z.enum(OLCRTC_PROVIDER_VALUES).optional(),
        defaultTransport: TransportInputSchema.optional(),
        autoGenerateRooms: z.boolean().optional(),
        defaultJitsiInstance: z.string().max(255).optional(),
        dns: z.string().max(64).optional(),
        maxSessionDuration: z.string().max(32).optional()
    })
    export type RequestBody = z.infer<typeof RequestBodySchema>
    export const ResponseSchema = z.object({ response: OlcrtcSettingsSchema })
}

const ServerFieldsSchema = z.object({
    enabled: z.boolean().optional(),
    provider: z.enum(OLCRTC_PROVIDER_VALUES).optional(),
    transport: TransportInputSchema.optional(),
    roomId: z.string().max(512).optional(),
    autoGenerateRoom: z.boolean().optional(),
    jitsiInstance: z.string().max(255).optional(),
    authToken: z.string().max(4096).optional(),
    dns: z.string().max(64).optional(),
    maxSessionDuration: z.string().max(32).optional(),
    dtlsProfile: z.string().max(64).optional(),
    statsPort: z.number().int().min(1).max(65535).optional(),
    transportOptions: OlcrtcTransportOptionsSchema.optional(),
    debug: z.boolean().optional(),
    organizerToken: z.string().max(4096).optional()
})

export namespace CreateOlcrtcServerCommand {
    export const url = `${ROOT}/olcrtc/servers`
    export const TSQ_url = url
    export const endpointDetails = { REQUEST_METHOD: 'post' as const }
    export const RequestBodySchema = ServerFieldsSchema.extend({ nodeUuid: z.uuid() })
    export type RequestBody = z.infer<typeof RequestBodySchema>
    export const ResponseSchema = z.object({ response: OlcrtcServerSchema })
}

export namespace UpdateOlcrtcServerCommand {
    export const url = `${ROOT}/olcrtc/servers`
    export const TSQ_url = `${ROOT}/olcrtc/servers/:uuid`
    export const endpointDetails = { REQUEST_METHOD: 'patch' as const }
    export const RequestParamSchema = z.object({ uuid: z.uuid() })
    export const RequestBodySchema = ServerFieldsSchema
    export type RequestBody = z.infer<typeof RequestBodySchema>
    export const ResponseSchema = z.object({ response: OlcrtcServerSchema })
}

export namespace DeleteOlcrtcServerCommand {
    export const url = `${ROOT}/olcrtc/servers`
    export const TSQ_url = `${ROOT}/olcrtc/servers/:uuid`
    export const endpointDetails = { REQUEST_METHOD: 'delete' as const }
    export const RequestParamSchema = z.object({ uuid: z.uuid() })
    export const ResponseSchema = z.object({ response: z.object({ ok: z.boolean() }) })
}

export namespace GenerateOlcrtcRoomCommand {
    export const url = `${ROOT}/olcrtc/servers`
    export const TSQ_url = `${ROOT}/olcrtc/servers/:uuid/generate-room`
    export const endpointDetails = { REQUEST_METHOD: 'post' as const }
    export const RequestParamSchema = z.object({ uuid: z.uuid() })
    export const RequestBodySchema = z.object({
        organizerToken: z.string().max(4096).optional(),
        syncNode: z.boolean().optional()
    })
    export const ResponseSchema = z.object({
        response: z.object({
            roomId: z.string(),
            server: OlcrtcServerSchema,
            synced: z.boolean(),
            syncError: z.string().nullable()
        })
    })
}

export namespace GetOlcrtcServerStatusCommand {
    export const url = `${ROOT}/olcrtc/servers`
    export const TSQ_url = `${ROOT}/olcrtc/servers/:uuid/status`
    export const RequestParamSchema = z.object({ uuid: z.uuid() })
    export const ResponseSchema = z.object({ response: OlcrtcServerStatusSchema })
}

export namespace SyncOlcrtcCommand {
    export const url = `${ROOT}/olcrtc/sync`
    export const TSQ_url = url
    export const endpointDetails = { REQUEST_METHOD: 'post' as const }
    export const ResponseSchema = z.object({
        response: z.object({
            nodes: z.array(
                z.object({
                    nodeUuid: z.uuid(),
                    nodeName: z.string(),
                    ok: z.boolean(),
                    error: z.string().nullable(),
                    roomId: z.string().nullable(),
                    keys: z.number().int()
                })
            )
        })
    })
}

export namespace GetOlcrtcUsersCommand {
    export const url = `${ROOT}/olcrtc/users`
    export const TSQ_url = url
    export const RequestQuerySchema = z.object({
        start: z.number().int().min(0).optional(),
        size: z.number().int().min(1).max(1000).optional(),
        search: z.string().max(128).optional()
    })
    export type RequestQuery = z.infer<typeof RequestQuerySchema>
    export const ResponseSchema = z.object({
        response: z.object({ total: z.number().int(), users: z.array(OlcrtcUserSchema) })
    })
}

export namespace GenerateOlcrtcKeysCommand {
    export const url = `${ROOT}/olcrtc/users/generate-keys`
    export const TSQ_url = url
    export const endpointDetails = { REQUEST_METHOD: 'post' as const }
    export const RequestBodySchema = z.object({ rotateAll: z.boolean().optional() })
    export const ResponseSchema = z.object({
        response: z.object({ created: z.number().int(), rotated: z.number().int() })
    })
}

export namespace UpdateOlcrtcUserCommand {
    export const url = `${ROOT}/olcrtc/users`
    export const TSQ_url = `${ROOT}/olcrtc/users/:userId`
    export const endpointDetails = { REQUEST_METHOD: 'patch' as const }
    export const RequestParamSchema = z.object({ userId: z.string() })
    export const RequestBodySchema = z.object({
        enabled: z.boolean().optional(),
        rotateKey: z.boolean().optional()
    })
    export const ResponseSchema = z.object({ response: OlcrtcUserSchema })
}

export namespace GetOlcrtcUserLinksCommand {
    export const url = `${ROOT}/olcrtc/users`
    export const TSQ_url = `${ROOT}/olcrtc/users/:userId/links`
    export const RequestParamSchema = z.object({ userId: z.string() })
    export const ResponseSchema = z.object({
        response: z.object({
            user: OlcrtcUserSchema,
            links: z.array(OlcrtcUserLinkSchema),
            subscription: z.string()
        })
    })
}
