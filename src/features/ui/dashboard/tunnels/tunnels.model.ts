import { asRecord, asRows, isJobId, safeLabel, type Data } from '../../../../pages/dashboard/maintenance/maintenance.model.ts'

export const tunnelActions = {
    management: ['tunnels.management.catalog', 'tunnels.management.plan', 'tunnels.management.apply', 'tunnels.management.status', 'tunnels.management.disable'],
    cascade: ['tunnels.cascade.catalog', 'tunnels.cascade.plan', 'tunnels.cascade.apply', 'tunnels.cascade.status', 'tunnels.cascade.recover'],
    direct: ['tunnels.direct.catalog','tunnels.direct.plan','tunnels.direct.apply','tunnels.direct.status','tunnels.direct.recover']
} as const
export type TunnelType = keyof typeof tunnelActions
export type TunnelAction = (typeof tunnelActions)[TunnelType][number]
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
export const validNodeId = (id: unknown): id is string => typeof id === 'string' && uuid.test(id)
export const validPort = (port: unknown): port is number => typeof port === 'number' && Number.isInteger(port) && port > 1023 && port <= 65535 && port !== 2222
export const managementFirewallActions = ['tunnels.management.firewall.plan', 'tunnels.management.firewall.apply', 'tunnels.management.firewall.rollback'] as const
export const tunnelReady = (capabilities: Set<string>, type: TunnelType) => tunnelActions[type].every(action => capabilities.has(action))
export const managementFirewallReady = (capabilities: Set<string>) => managementFirewallActions.every(action => capabilities.has(action))
export const managementLifecycleActions = [
    'tunnels.management.check',
    'tunnels.management.enable.plan',
    'tunnels.management.enable.apply',
    'tunnels.management.disable.plan',
    'tunnels.management.disable.apply',
    'tunnels.management.delete.plan',
    'tunnels.management.delete.apply',
    'tunnels.management.rollback',
] as const
export const managementLifecycleReady = (capabilities: Set<string>) => managementLifecycleActions.every(action => capabilities.has(action))
export const catalogOptions = (value: unknown) => asRows(value).filter(n => validNodeId(n.uuid) && !!safeLabel(n.name)).map(n => ({value: String(n.uuid), label: safeLabel(n.name)}))
export function planValid(value: unknown, type: TunnelType = 'cascade'): boolean {
    const result = asRecord(value)
    return result.status === 'ok' && isJobId(result.planId) && result.applyEnabled !== false && (type !== 'management' || result.safeToApply === true)
}
export function catalogContains(catalog: Data, nodeUuid: string): boolean {
    return catalogOptions(catalog.nodes).some(n => n.value === nodeUuid)
}
export type CascadeForm = {
    entryUuid: string; exitUuid: string; sourceHostUuid: string; clientPort: number | string;
    bridgePort: number | string; sshPort: number | string; tunnelPort: number | string;
    mode: 'reverse' | 'direct'; exitSourceHostUuid?: string; remark: string; squadUuids: string[]
}
export const blankCascade: CascadeForm = {entryUuid:'',exitUuid:'',sourceHostUuid:'',clientPort:8444,bridgePort:20080,sshPort:22222,tunnelPort:20081,mode:'reverse',remark:'',squadUuids:[]}
export function cascadePayload(form: CascadeForm, catalog: Data): Data | null {
    const entry=asRows(catalog.nodes).find(n=>n.uuid===form.entryUuid)
    const exit=asRows(catalog.nodes).find(n=>n.uuid===form.exitUuid)
    if (!entry || !exit || !validNodeId(form.entryUuid) || !validNodeId(form.exitUuid) || form.entryUuid===form.exitUuid) return null
    if (!validNodeId(form.sourceHostUuid)||!asRows(entry.sources).some(s=>s.uuid===form.sourceHostUuid))return null
    const direct=form.mode==='direct'
    if(direct&&(!validNodeId(form.exitSourceHostUuid)||form.exitSourceHostUuid===form.sourceHostUuid||!asRows(exit.sources).some(s=>s.uuid===form.exitSourceHostUuid)))return null
    const ports=direct?[form.clientPort,form.bridgePort]:[form.clientPort,form.bridgePort,form.sshPort,form.tunnelPort]
    if (!ports.every(validPort)||(!direct&&new Set(ports).size!==4))return null
    if ((!direct&&form.mode!=='reverse')||!form.remark.trim()||form.remark.length>100||/[\u0000-\u001f\u007f]/.test(form.remark))return null
    if (!form.squadUuids.length||form.squadUuids.length>32||new Set(form.squadUuids).size!==form.squadUuids.length||!form.squadUuids.every(id=>validNodeId(id)&&asRows(catalog.squads).some(s=>s.uuid===id)))return null
    if(direct){const {sshPort:_,tunnelPort:__,...rest}=form;return {...rest,remark:form.remark.trim()}}
    const {exitSourceHostUuid:_,...rest}=form;return {...rest,remark:form.remark.trim()}
}

/** The host journal's public schema is operationId, never its on-disk id. */
export function cascadePending(value: unknown): Data[] {
    return asRows(value).filter(p => isJobId(p.operationId) &&
        (p.status==='applying' || p.status==='rollback_failed'))
}
export function managementDiagnostics(value: unknown) {
    const r = asRecord(value)
    const checks = asRecord(r.checks)
    const fw = r.firewallAudit && typeof r.firewallAudit === 'object' ? asRecord(r.firewallAudit) : null
    const boolOrNull = (v: unknown) => typeof v === 'boolean' ? v : null
    const strList = (v: unknown) => Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length > 0) : []
    return {
        routeState: safeLabel(r.routeState),
        readyForManualSwitch: r.readyForManualSwitch === true,
        writerFenceQualified: r.writerFenceQualified === true,
        autoFailoverEnabled: r.autoFailoverEnabled === true,
        hotFailoverBlockedReason: safeLabel(r.hotFailoverBlockedReason),
        hotFailoverBlockedReasonEn: safeLabel(r.hotFailoverBlockedReasonEn),
        reasons: strList(r.reasons),
        sshReachable: boolOrNull(checks.sshReachable),
        allowTcpForwarding: boolOrNull(checks.allowTcpForwarding),
        allowTcpForwardingValue: safeLabel(checks.allowTcpForwardingValue),
        loopbackDirectTcpip: boolOrNull(checks.loopbackDirectTcpip),
        tlsFingerprintMatch: boolOrNull(checks.tlsFingerprintMatch),
        mtlsRejectsUnauthenticated: boolOrNull(checks.mtlsRejectsUnauthenticated),
        firewallAudit: fw ? {
            loopbackAllowed: boolOrNull(fw.loopbackAllowed),
            currentPanelAllowed: boolOrNull(fw.currentPanelAllowed),
            stalePanelIps: strList(fw.stalePanelIps),
            needsReconcile: fw.needsReconcile === true,
        } : null,
    }
}
export function cascadeStatus(value:unknown){
    const r=asRecord(value)
    return {
        tunnelHealthy:typeof r.tunnelHealthy==='boolean'?r.tunnelHealthy:null,
        hostPublished:typeof r.hostPublished==='boolean'?r.hostPublished:null,
        listenerOnly:r.checkScope==='listener_service_only',
    }
}

export function managementLifecycleCheck(value: unknown) {
    const r = asRecord(value)
    const c = asRecord(r.checks)
    const boolOrNull = (v: unknown) => typeof v === 'boolean' ? v : null
    const strList = (v: unknown) => Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length > 0) : []
    return {
        lifecycleState: safeLabel(r.lifecycleState) || 'not_configured',
        allPassed: r.allPassed === true,
        enrolled: boolOrNull(c.enrolled),
        sshReachable: boolOrNull(c.sshReachable),
        keyOptionsOk: boolOrNull(c.keyOptionsOk),
        firewallRulesOk: boolOrNull(c.firewallRulesOk),
        persistentUnitInstalled: boolOrNull(c.persistentUnitInstalled),
        persistentUnitEnabled: boolOrNull(c.persistentUnitEnabled),
        tunnelForwardOk: boolOrNull(c.tunnelForwardOk),
        nodeConnectedInPanel: boolOrNull(c.nodeConnectedInPanel),
        foreignRules: strList(r.foreignRules),
        lastOperationId: isJobId(r.lastOperationId) ? String(r.lastOperationId) : '',
        rollbackAvailable: r.rollbackAvailable === true,
        reasons: strList(r.reasons),
    }
}

export const managementModeActions = ['tunnels.management.mode.get', 'tunnels.management.mode.set'] as const
export const managementModeReady = (capabilities: Set<string>) => managementModeActions.every(action => capabilities.has(action))
export type ReserveMode = 'auto' | 'manual'
export type ReserveOverride = ReserveMode | 'inherit'
export type ReserveAutoStatus = 'enabled' | 'already_enabled' | 'intervention_required' | 'failed'
export type ReserveAutoAttempt = {
    at: string; trigger: string; status: ReserveAutoStatus; modeSource: string;
    reasons: string[]; operationId: string; rollbackAvailable: boolean; checkAllPassed: boolean | null
}
const reserveAutoStatuses: string[] = ['enabled', 'already_enabled', 'intervention_required', 'failed']
export function reserveAutoAttempt(value: unknown): ReserveAutoAttempt | null {
    const r = asRecord(value)
    if (typeof r.status !== 'string' || !reserveAutoStatuses.includes(r.status)) return null
    return {
        at: safeLabel(r.at),
        trigger: safeLabel(r.trigger),
        status: r.status as ReserveAutoStatus,
        modeSource: safeLabel(r.modeSource),
        reasons: Array.isArray(r.reasons) ? r.reasons.filter((x): x is string => typeof x === 'string' && x.length > 0).map(x => safeLabel(x)) : [],
        operationId: isJobId(r.operationId) ? String(r.operationId) : '',
        rollbackAvailable: r.rollbackAvailable === true,
        checkAllPassed: typeof r.checkAllPassed === 'boolean' ? r.checkAllPassed : null,
    }
}
export function managementModeState(value: unknown) {
    const r = asRecord(value)
    const mode = (v: unknown): ReserveMode => v === 'auto' ? 'auto' : 'manual'
    const overrides = asRecord(r.nodeOverrides)
    const lastAuto: Record<string, ReserveAutoAttempt> = {}
    for (const [k, v] of Object.entries(asRecord(r.lastAuto))) {
        const parsed = reserveAutoAttempt(v)
        if (validNodeId(k) && parsed) lastAuto[k.toLowerCase()] = parsed
    }
    return {
        ok: r.status === 'ok',
        globalMode: mode(r.globalMode),
        nodeOverrides: Object.fromEntries(Object.entries(overrides).filter(([k, v]) => validNodeId(k) && (v === 'auto' || v === 'manual')).map(([k, v]) => [k.toLowerCase(), v as ReserveMode])) as Record<string, ReserveMode>,
        lastAuto,
    }
}
export const effectiveReserveMode = (state: ReturnType<typeof managementModeState>, nodeUuid: string): { mode: ReserveMode; override: ReserveOverride } => {
    const override: ReserveOverride = state.nodeOverrides[nodeUuid.toLowerCase()] ?? 'inherit'
    const resolved: string = override
    return { mode: resolved === 'inherit' ? state.globalMode : resolved === 'auto' ? 'auto' : 'manual', override }
}
