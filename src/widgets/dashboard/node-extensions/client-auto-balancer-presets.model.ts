import { z } from 'zod'
import { applyBalancerSettings, BALANCER_SETTINGS, incompatibleReason, record } from './client-auto-balancer.model.ts'
import type { AutoBalancerSettings, Json } from './client-auto-balancer.model.ts'

export const PRESETS = ['stable', 'ping', 'roundRobin', 'ru', 'full', 'manual'] as const
export type Preset = typeof PRESETS[number]
export type PresetInput = {
    preset: Preset
    settings: AutoBalancerSettings
    whitelist: string
    inheritDirect: boolean
    dns: string
    rules: string
}
const textArray = z.array(z.string().trim().min(1)).min(1).max(1000)
const ipv4 = z.ipv4(), ipv6 = z.ipv6(), cidrv4 = z.cidrv4(), cidrv6 = z.cidrv6()
const ipMatcher = z.string().trim().refine((value) => [ipv4, ipv6, cidrv4, cidrv6].some((schema) => schema.safeParse(value).success) || /^geoip:!?[a-z0-9_-]+$/i.test(value), 'Недопустимый IP/CIDR или geoip')
const hostname = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i
const domainMatcher = z.string().trim().refine((value) => {
    if (/^(?:domain:|full:)/.test(value)) return hostname.test(value.slice(value.indexOf(':') + 1))
    if (/^geosite:[a-z0-9_-]+(?:@[a-z0-9_-]+)?$/i.test(value)) return true
    if (/^keyword:[^\s\u0000-\u001f]+$/.test(value)) return true
    if (value.startsWith('regexp:') && value.length > 7 && !/[\r\n\u0000]/.test(value)) {
        try { new RegExp(value.slice(7)); return true } catch { return false }
    }
    return hostname.test(value) && !/^\d+(?:\.\d+){3}$/.test(value)
}, 'Недопустимый домен или Xray-маска').transform((value) => value.includes(':') ? value : `domain:${value}`)
const portMatcher = z.string().refine((value) => value.split(',').every((part) => {
    const m = /^(\d+)(?:-(\d+))?$/.exec(part.trim())
    return !!m && Number(m[1]) >= 1 && Number(m[2] ?? m[1]) <= 65535 && Number(m[1]) <= Number(m[2] ?? m[1])
}), 'Недопустимые порты')
const broadDirect = (value: string) => /^(?:0\.0\.0\.0\/0|::\/0|geoip:!.*|regexp:\^?\.\*[\$]?)$/i.test(value)
const fieldRule = z.strictObject({
    type: z.literal('field'), outboundTag: z.enum(['proxy', 'direct', 'block']),
    domain: z.array(domainMatcher).min(1).max(1000).optional(),
    ip: z.array(ipMatcher).min(1).max(1000).optional(),
    source: z.array(ipMatcher).min(1).max(1000).optional(),
    inboundTag: textArray.optional(), protocol: z.array(z.enum(['http','tls','quic','bittorrent'])).min(1).optional(),
    network: z.enum(['tcp','udp','tcp,udp','udp,tcp']).optional(), port: portMatcher.optional(), sourcePort: portMatcher.optional()
}).refine((rule) => rule.outboundTag === 'proxy' || !!(rule.domain || rule.ip || rule.source || rule.inboundTag || rule.protocol || rule.port || rule.sourcePort || rule.network === 'tcp' || rule.network === 'udp'), 'Безусловное правило должно вести через proxy')
const manualRulesSchema = z.array(fieldRule.refine((rule) => rule.outboundTag !== 'direct' || ![...(rule.domain ?? []),...(rule.ip ?? [])].some(broadDirect), 'Недопустимый универсальный direct')).max(1000)
const dnsAddress = z.string().trim().min(1).max(2048).refine((value) => {
    if (value === 'localhost' || ipv4.safeParse(value).success || ipv6.safeParse(value).success) return true
    if (/^(https|https\+local|quic\+local|tcp|tcp\+local|udp):\/\//.test(value)) {
        try { const url = new URL(value); return !!url.hostname && !url.username && !url.password } catch { return false }
    }
    return false
}, 'Укажите IP, localhost или DNS URL')
const dnsSchema = z.strictObject({
    servers: z.array(z.union([dnsAddress, z.strictObject({address:dnsAddress, port:z.number().int().min(1).max(65535).optional(), domains:z.array(domainMatcher).optional(), expectIPs:z.array(ipMatcher).optional(), skipFallback:z.boolean().optional(), queryStrategy:z.enum(['UseIP','UseIPv4','UseIPv6']).optional()})])).min(1).max(100),
    queryStrategy: z.enum(['UseIP','UseIPv4','UseIPv6']).optional(),
    disableCache:z.boolean().optional(), disableFallback:z.boolean().optional(), disableFallbackIfMatch:z.boolean().optional(),
    tag:z.string().min(1).optional()
})
const LOCAL_IPS = ['10.0.0.0/8','172.16.0.0/12','192.168.0.0/16','127.0.0.0/8','169.254.0.0/16','::1/128','fc00::/7','fe80::/10']
const LOCAL_DOMAINS = ['full:localhost','domain:local','domain:lan','domain:home.arpa']
const direct = (kind: 'domain' | 'ip', values: string[]): Json => ({type:'field', [kind]:values, outboundTag:'direct'})
const PROXY_RULE: Json = { type:'field', network:'tcp,udp', outboundTag:'proxy' }
function rulesFrom(base: Json): Json[] {
    return Array.isArray(record(base.routing).rules) ? (record(base.routing).rules as unknown[]).map(record) : []
}
function parseJson<T>(input: string, schema: z.ZodType<T>, label: string): T | undefined {
    if (!input.trim()) return undefined
    let value: unknown
    try { value = JSON.parse(input) } catch { throw Error(`${label}: некорректный JSON`) }
    const parsed = schema.safeParse(value)
    if (!parsed.success) throw Error(`${label}: ${parsed.error.issues[0]?.message ?? 'недопустимые параметры'}`)
    return parsed.data
}
export function parseWhitelist(input: string): Json[] {
    const domains = new Set<string>(), ips = new Set<string>()
    const entries = input.split(/\r?\n/).map((v) => v.trim()).filter(Boolean)
    if (entries.length > 1000) throw Error('Белый список: не более 1000 строк')
    for (const entry of entries) {
        if (broadDirect(entry)) throw Error(`Белый список: недопустимое универсальное исключение «${entry}»`)
        const ip = ipMatcher.safeParse(entry)
        if (ip.success) { ips.add(ip.data); continue }
        const domain = domainMatcher.safeParse(entry)
        if (!domain.success || /^\d+(?:\.\d+){3}$/.test(entry)) throw Error(`Белый список: недопустимое значение «${entry}»`)
        domains.add(domain.data)
    }
    return [...(domains.size ? [direct('domain',[...domains])] : []), ...(ips.size ? [direct('ip',[...ips])] : [])]
}
export function validatePresetInput(input: PresetInput): void {
    BALANCER_SETTINGS.parse(input.settings)
    parseWhitelist(input.whitelist)
    if (input.preset === 'manual') {
        parseJson(input.dns, dnsSchema, 'DNS')
        parseJson(input.rules, manualRulesSchema, 'Маршрутизация')
    }
}
function isProxyCatchAll(rule: Json) {
    return rule.outboundTag === 'proxy' && (rule.network == null || ['tcp,udp','udp,tcp'].includes(String(rule.network))) &&
        Object.keys(rule).every((key)=>['type','network','outboundTag'].includes(key))
}
export function applyPreset(base: Json, input: PresetInput): Json {
    validatePresetInput(input)
    // Reject advanced templates even when the preset replaces routing; never silently strip an injector or observatory.
    if (incompatibleReason(base)) throw Error('Выбранная основа несовместима с клиентским балансировщиком. Выберите стандартную конфигурацию.')
    const { preset } = input
    const strictRoutes = preset === 'ru' || preset === 'full'
    const currentRules = rulesFrom(base)
    const explicit = preset === 'manual' ? parseJson(input.rules, manualRulesSchema, 'Маршрутизация') : undefined
    const replaceRules = strictRoutes || explicit !== undefined
    const routing = {...record(base.routing)}
    const whitelist = parseWhitelist(input.whitelist)
    const extraDirect = replaceRules && input.inheritDirect ? currentRules.filter((rule) => rule.outboundTag === 'direct' &&
        (Array.isArray(rule.domain) && rule.domain.length > 0 || Array.isArray(rule.ip) && rule.ip.length > 0) &&
        ![...(Array.isArray(rule.domain) ? rule.domain : []), ...(Array.isArray(rule.ip) ? rule.ip : [])].some((value)=>typeof value==='string' && broadDirect(value))) : []
    let rules: Json[]
    if (strictRoutes) {
        rules = [direct('domain', LOCAL_DOMAINS), direct('ip', LOCAL_IPS)]
        if (preset === 'ru') rules.push(direct('domain',['domain:ru','domain:su','domain:xn--p1ai','geosite:category-ru']),direct('ip',['geoip:ru']))
        rules.push(...extraDirect, ...whitelist, PROXY_RULE)
        // With a final proxy rule IPIfNonMatch cannot make a second pass for domain destinations.
        routing.domainStrategy = 'IPOnDemand'
        // A custom routing balancer can contain an alternate catch-all; do not retain it in a strict preset.
        delete routing.balancers
    } else {
        const inherited = explicit ?? currentRules
        const catchAll = inherited.findIndex(isProxyCatchAll)
        if (catchAll >= 0) rules = [...extraDirect,...whitelist,...inherited]
        else rules = [...extraDirect,...whitelist,...inherited,PROXY_RULE]
    }
    routing.rules = rules
    const result: Json = { ...base, routing }
    const dns = preset === 'manual' ? parseJson(input.dns,dnsSchema,'DNS') : undefined
    if (dns) result.dns = dns
    // Ensure target outbounds actually exist and have intended protocols.
    const outbounds = Array.isArray(base.outbounds) ? [...base.outbounds] : []
    for (const [tag, protocol] of [['direct','freedom'],['block','blackhole']] as const) {
        if (!rules.some((rule) => rule.outboundTag === tag)) continue
        const existing = outbounds.filter((outbound)=>record(outbound).tag === tag)
        if (!existing.length) outbounds.push({tag,protocol})
        else if (existing.length !== 1 || record(existing[0]).protocol !== protocol) throw Error(`Основа: тег ${tag} имеет несовместимый протокол`)
        else if (tag === 'direct' && (record(existing[0]).proxySettings || record(existing[0]).streamSettings)) throw Error('Основа: direct использует дополнительные транспортные параметры')
    }
    result.outbounds = outbounds
    const strategy = preset === 'ping' ? 'leastPing' : preset === 'roundRobin' ? 'roundRobin' : preset === 'manual' ? input.settings.strategy ?? 'leastLoad' : 'leastLoad'
    return applyBalancerSettings(result, true, {...input.settings, strategy})
}
