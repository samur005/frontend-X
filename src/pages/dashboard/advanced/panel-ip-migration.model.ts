/** Read-only snapshot of an existing node. Do not copy SSH data, proxy URLs or secrets into a plan. */
export interface MigrationNode {
    uuid: string
    name: string
    address: string
    port: number | null
    isConnected: boolean
    isConnecting: boolean
    isDisabled: boolean
    hasProxy: boolean
}

export type MigrationHealth = 'online' | 'offline' | 'connecting' | 'disabled' | 'unknown'
export type MigrationReview = 'proxy' | 'address' | 'port' | 'disabled'

/** One ordinary unicast IPv4 address, not a CIDR, URL, command, or wildcard. */
export function parsePanelIpv4(value: unknown): string | null {
    if (typeof value !== 'string' || value.length > 32) return null
    const address = value.trim()
    if (!/^(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){3}$/.test(address)) return null
    const octets = address.split('.').map(Number)
    if (octets.some(n => n > 255) || octets[0] === 0 || octets[0] === 127 || octets[0] >= 224 ||
        (octets[0] === 169 && octets[1] === 254)) return null
    return address
}

function safeText(value: unknown, limit: number): string {
    return typeof value === 'string' && value.length <= limit && !/[\x00-\x1f\x7f]/.test(value)
        ? value.trim() : ''
}

function validDirectHost(value: string) {
    if (parsePanelIpv4(value)) return true
    if (!value || /^[\d.]+$/.test(value) || value.length > 253) return false
    const host = value.endsWith('.') ? value.slice(0, -1) : value
    return host.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))
}

export function migrationHealth(node: MigrationNode): MigrationHealth {
    return node.isDisabled === true ? 'disabled' : node.isConnecting === true ? 'connecting' :
        node.isConnected === true ? 'online' : node.isConnected === false ? 'offline' : 'unknown'
}

export function formatMigrationTarget(node: MigrationNode) {
    const address = safeText(node.address, 253)
    const port = typeof node.port === 'number' && Number.isInteger(node.port) && node.port >= 1 && node.port <= 65535
        ? node.port : null
    const review: MigrationReview | null = node.hasProxy ? 'proxy' : node.isDisabled ? 'disabled' :
        !validDirectHost(address) ? 'address' : port === null ? 'port' : null
    return {
        uuid: node.uuid, name: safeText(node.name, 128), address, port,
        health: migrationHealth(node), review
    }
}

export type MigrationTarget = ReturnType<typeof formatMigrationTarget>

export type PanelIpMigrationPlan =
    | { ok: false; error: 'old-ip' | 'new-ip' | 'same-ip' | 'selection' }
    | { ok: true; oldSource: string; newSource: string; targets: MigrationTarget[] }

export function buildPanelIpMigrationPlan(
    oldInput: unknown, newInput: unknown, selected: readonly string[], nodes: readonly MigrationNode[] | undefined
): PanelIpMigrationPlan {
    const oldIp = parsePanelIpv4(oldInput)
    if (!oldIp) return { ok: false, error: 'old-ip' }
    const newIp = parsePanelIpv4(newInput)
    if (!newIp) return { ok: false, error: 'new-ip' }
    if (oldIp === newIp) return { ok: false, error: 'same-ip' }
    if (!nodes || selected.length === 0 || new Set(selected).size !== selected.length) {
        return { ok: false, error: 'selection' }
    }
    const byId = new Map(nodes.map(node => [node.uuid, node]))
    if (byId.size !== nodes.length || selected.some(uuid => !byId.has(uuid))) {
        return { ok: false, error: 'selection' }
    }
    return {
        ok: true, oldSource: `${oldIp}/32`, newSource: `${newIp}/32`,
        targets: selected.map(uuid => formatMigrationTarget(byId.get(uuid)!))
    }
}

/** Manual progress cannot silently apply to changed targets or to another source pair. */
export function migrationScope(plan: PanelIpMigrationPlan): string {
    return plan.ok ? JSON.stringify([
        plan.oldSource, plan.newSource,
        plan.targets.map(target => [target.uuid, target.address, target.port, target.review])
    ]) : ''
}
