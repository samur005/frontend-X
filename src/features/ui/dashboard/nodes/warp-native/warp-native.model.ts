export type WarpOperation = 'install' | 'uninstall' | 'service' | 'restart' | 'route-add' | 'route-update' | 'route-remove'

export interface WarpRemoteSummary {
    installed?: unknown
    manageable?: unknown
    active?: unknown
    autostart?: unknown
    guardLoaded?: unknown
    watchdogMinutes?: unknown
    hasAccount?: unknown
    archSupported?: unknown
}

export interface WarpStatusSummary {
    exclusive?: unknown
    routePresent?: unknown
    routeManaged?: unknown
    remote?: WarpRemoteSummary
}

export function defaultWarpOperation(remote: WarpRemoteSummary): WarpOperation {
    return remote.installed === true ? 'service' : 'install'
}

export function warpOperationRequiresExclusiveProfile(op: WarpOperation): boolean {
    return op !== 'install' && op !== 'uninstall'
}

export function warpOperationDisabled(op: WarpOperation, status: WarpStatusSummary | null, remote: WarpRemoteSummary): boolean {
    switch (op) {
        case 'install':
            return remote.installed !== false || remote.archSupported === false
        case 'uninstall':
            return remote.installed !== true || status?.routePresent !== false
        case 'service':
            return remote.manageable !== true
        case 'restart':
            return remote.manageable !== true || remote.active !== true
        case 'route-add':
            return remote.manageable !== true || remote.active !== true || remote.autostart !== true || remote.guardLoaded !== true || status?.routePresent !== false
        case 'route-update':
            return remote.manageable !== true || remote.active !== true || remote.autostart !== true || remote.guardLoaded !== true || status?.routeManaged !== true
        case 'route-remove':
            return status?.routeManaged !== true
    }
}

export function buildWarpPlanPayload(input: {
    nodeUuid: string
    operation: WarpOperation
    active: boolean
    autostart: boolean
    watchdogMinutes: number
    domains: string[]
    inbounds: string[]
    keepAccount: boolean
    remote: WarpRemoteSummary
}) {
    const { nodeUuid, operation, active, autostart, watchdogMinutes, domains, inbounds, keepAccount, remote } = input
    if (operation === 'install') {
        return { nodeUuid, operation, active: true, autostart, watchdogMinutes, domains: [], inbounds: [] }
    }
    if (operation === 'uninstall') {
        return { nodeUuid, operation, active: false, autostart: false, watchdogMinutes: 0, domains: [], inbounds: [], keepAccount }
    }
    const editsDomains = operation === 'route-add' || operation === 'route-update'
    const route = editsDomains || operation === 'route-remove'
    return {
        nodeUuid,
        operation,
        active: route ? remote.active === true : active,
        autostart: route ? remote.autostart === true : autostart,
        watchdogMinutes: route ? (typeof remote.watchdogMinutes === 'number' ? remote.watchdogMinutes : 0) : watchdogMinutes,
        domains: editsDomains ? domains : [],
        inbounds: editsDomains ? inbounds : [],
    }
}
