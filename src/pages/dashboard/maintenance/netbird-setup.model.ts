import { asRecord, asRows, type Action, type Data } from './maintenance.model.ts'

export const NETBIRD_CLOUD = 'https://api.netbird.io'
export const netbirdPlanId = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{32}$(?![\s\S])/.test(v)
const netbirdUuid = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v)
const netbirdKey = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{12,128}$(?![\s\S])/.test(v)
const netbirdApiToken = (v: unknown): v is string => typeof v === 'string' && (v === '' || /^[A-Za-z0-9._-]{16,256}$(?![\s\S])/.test(v))
const netbirdOrigin = (v: unknown): v is string => typeof v === 'string' && /^https:\/\/[A-Za-z0-9.-]{3,242}(?::443)?\/?$(?![\s\S])/.test(v)

export function netbirdPlanPayload(panel: boolean, nodes: string[], join: boolean, origin: string, catalog: unknown): Data | null {
    const c = asRecord(catalog), available = asRows(c.nodes).filter(n => n.sshEnrolled === true).map(n => n.uuid)
    const joinAllowed = c.cloudJoinEnabled === true || c.joinEnabled === true
    if ((!panel && !nodes.length) || nodes.length > 3 || new Set(nodes).size !== nodes.length || nodes.some(n => !netbirdUuid(n) || !available.includes(n))) return null
    if (join) {
        if (!joinAllowed) return null
        if (c.fixedOriginJoinEnabled !== true && origin !== NETBIRD_CLOUD) return null
        if (!netbirdOrigin(origin)) return null
    }
    return { includePanel: panel, nodeUuids: nodes, join, managementUrl: join ? origin : NETBIRD_CLOUD }
}

export function netbirdApplyPayload(supported: Set<Action>, value: unknown, keys: Record<string, string>, now = Date.now() / 1000, tokenConfigured = false): Data | null {
    const p = asRecord(value), rows = asRows(p.targets), required = rows.filter(v => v.needsKey === true).map(v => v.target)
    if (!supported.has('netbird.setup.apply') || !netbirdPlanId(p.planId) || p.status !== 'ok' || p.state !== 'planned' || p.applyEnabled !== true || typeof p.expiresAt !== 'number' || p.expiresAt <= now || !rows.length || rows.length > 4 || required.some(v => v !== 'panel' && !netbirdUuid(v)) || new Set(required).size !== required.length) return null
    const providedEntries = Object.entries(keys).filter(([, v]) => v !== '')
    const provided = Object.fromEntries(providedEntries)
    if (Object.keys(provided).some(k => !required.includes(k) || !netbirdKey(provided[k])) || new Set(Object.values(provided)).size !== Object.keys(provided).length) return null
    const canAutoKey = tokenConfigured === true && p.join === true && p.managementUrl === NETBIRD_CLOUD
    if (!canAutoKey && Object.keys(provided).length !== required.length) return null
    return { planId: p.planId, setupKeys: provided }
}

export function netbirdDisconnectPayload(supported: Set<Action>, target: string, purge: boolean): Data | null {
    if (!supported.has('netbird.setup.disconnect') || typeof purge !== 'boolean') return null
    if (target !== 'panel' && !netbirdUuid(target)) return null
    return { target, purge }
}

export function netbirdTokenSetPayload(supported: Set<Action>, token: string): Data | null {
    if (!supported.has('netbird.setup.token.set') || !netbirdApiToken(token)) return null
    return { token }
}
