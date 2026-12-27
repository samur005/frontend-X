import { z } from 'zod'

export type Json = Record<string, unknown>
export const DEFAULT_BALANCER_NAME = '🎲 Автовыбор сервера'
export const BALANCER_SETTINGS = z.strictObject({
    name: z.string().trim().min(1).max(64).regex(/^[^\u0000-\u001f\u007f]+$/u).optional(),
    strategy: z.enum(['leastLoad', 'leastPing', 'roundRobin', 'random']).optional(),
    includeHostUuids: z.array(z.uuid()).min(1).max(1000).optional(),
    excludeHostUuids: z.array(z.uuid()).max(1000).optional()
})
export type AutoBalancerSettings = z.infer<typeof BALANCER_SETTINGS>
export type AutoBalancerStrategy = NonNullable<AutoBalancerSettings['strategy']>

export const defaultSettings = {
    name: DEFAULT_BALANCER_NAME,
    strategy: 'leastLoad'
} satisfies AutoBalancerSettings

export const record = (value: unknown): Json =>
    typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Json : {}

export function isBalancerActive(json: Json): boolean {
    return record(json.remnawave).autoBalancer === true
}
export function readBalancerSettings(json: Json): AutoBalancerSettings {
    return BALANCER_SETTINGS.parse(record(json.remnawave).autoBalancerSettings ?? {})
}
export function settingsFingerprint(json: Json): string {
    return JSON.stringify([isBalancerActive(json), readBalancerSettings(json)])
}

export function incompatibleReason(json: Json): string | null {
    const injector = record(json.remnawave)
    if (injector.injectHosts != null || injector.addVirtualHostAsOutbound === true) return 'injector'
    if (json.observatory) return 'observatory'
    if (Array.isArray(json.outbounds) && json.outbounds.some((item) => {
        const tag = record(item).tag
        return typeof tag === 'string' && (tag.startsWith('proxy') || tag.startsWith('rw-client-auto'))
    })) return 'outbounds'
    const routing = record(json.routing)
    if (routing.script) return 'routing-script'
    if (Array.isArray(routing.balancers) && routing.balancers.some((item) => record(item).tag === 'rw-client-auto')) return 'outbounds'
    if (Array.isArray(routing.rules) && routing.rules.some((item) => {
        const rule = record(item)
        const unconditional = !Object.keys(rule).some((key) => !['type', 'network', 'outboundTag', 'balancerTag'].includes(key))
        const networks = String(rule.network ?? '').split(',').map((x) => x.trim())
        const allNetworks = rule.network == null || (networks.includes('tcp') && networks.includes('udp'))
        return unconditional && allNetworks && rule.outboundTag !== 'proxy'
    })) return 'routing'
    return null
}

export function applyBalancerSettings(json: Json, active: boolean, settings?: AutoBalancerSettings): Json {
    if (active && incompatibleReason(json)) throw new Error('incompatible template')
    const result = { ...json }, injector = { ...record(result.remnawave) }
    if (active) injector.autoBalancer = true
    else delete injector.autoBalancer
    if (settings !== undefined) injector.autoBalancerSettings = BALANCER_SETTINGS.parse(settings)
    if (Object.keys(injector).length > 0) result.remnawave = injector
    else delete result.remnawave
    return result
}

export type PreviewHost = {
    uuid: string
    remark: string
    isHidden: boolean
    isDisabled: boolean
    inbound: { configProfileInboundUuid: string | null }
    tags: string[]
    excludeFromSubscriptionTypes: readonly string[]
    xrayJsonTemplateUuid?: null | string
}

const FOUR_G = /(?:^|[^a-z0-9])4g(?:$|[^a-z0-9])/i

export type PreviewStatus = 'eligible' | 'selected-out' | 'excluded' | 'hidden' | 'disabled' | 'no-inbound' | 'excluded-format' | 'clone' | '4g' | 'advanced-template' | 'unknown-template' | 'name-conflict'

export function previewBalancerHosts(
    hosts: PreviewHost[],
    inboundTags: Map<string, string>,
    advancedTemplates: Set<string>,
    settings: AutoBalancerSettings,
    unknownTemplates: Set<string> = new Set()
): Array<{ uuid: string; remark: string; status: PreviewStatus }> {
    const name = settings.name?.trim() || DEFAULT_BALANCER_NAME
    const included = settings.includeHostUuids ? new Set(settings.includeHostUuids) : null
    const excluded = new Set(settings.excludeHostUuids)
    const result: Array<{ uuid: string; remark: string; status: PreviewStatus }> = []
    const seen = new Set<string>()
    for (const host of hosts) {
        if (seen.has(host.uuid)) continue
        seen.add(host.uuid)
        const inbound = host.inbound.configProfileInboundUuid
        let status: PreviewStatus = 'eligible'
        if (host.isHidden) status = 'hidden'
        else if (host.isDisabled) status = 'disabled'
        else if (host.excludeFromSubscriptionTypes.includes('XRAY_JSON')) status = 'excluded-format'
        else if ([DEFAULT_BALANCER_NAME, name].includes(host.remark)) status = 'name-conflict'
        else if (!inbound) status = 'no-inbound'
        else if (host.tags.includes('CB:CLONE')) status = 'clone'
        else if ([host.remark, inboundTags.get(inbound) ?? '', ...host.tags].some((value) => FOUR_G.test(value))) status = '4g'
        else if (host.xrayJsonTemplateUuid && advancedTemplates.has(host.xrayJsonTemplateUuid)) status = 'advanced-template'
        else if (host.xrayJsonTemplateUuid && unknownTemplates.has(host.xrayJsonTemplateUuid)) status = 'unknown-template'
        else if (excluded.has(host.uuid)) status = 'excluded'
        else if (included && !included.has(host.uuid)) status = 'selected-out'
        result.push({ uuid: host.uuid, remark: host.remark, status })
    }
    return result
}
