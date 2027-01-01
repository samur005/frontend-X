export const sections = [
    'components', 'backups', 'checker', 'netbird', 'ipv6', 'certificates', 'updates', 'automation'
] as const
export type Section = (typeof sections)[number]

export const statusActions = {
    components: 'components.status',
    backups: 'backup.status',
    checker: 'checker.status',
    netbird: 'netbird.status',
    ipv6: 'ipv6.status',
    certificates: 'certificates.status',
    updates: 'updates.status',
    automation: 'automation.status'
} as const satisfies Record<Section, string>

export const operationActions = [
    'components.restart', 'backup.create', 'backup.prune', 'checker.check', 'netbird.check',
    'netbird.join', 'netbird.migrate', 'certificates.renew', 'updates.check', 'updates.apply',
    'automation.update'
] as const
export type Operation = (typeof operationActions)[number]
export type StatusAction = (typeof statusActions)[Section]
export type Action = Operation | StatusAction | 'certificates.catalog' | 'certificates.plan' | 'certificates.apply' | 'certificates.recover' | 'netbird.setup.catalog' | 'netbird.setup.plan' | 'netbird.setup.apply' | 'netbird.setup.status' | 'netbird.setup.recover' | 'netbird.setup.disconnect' | 'netbird.setup.token.status' | 'netbird.setup.token.set' | 'capabilities' | 'job.status' | 'backup.list' | 'backup.restore.status' | 'backup.restore.plan' | 'backup.restore.cache.plan' | 'backup.restore.apply' | 'backup.restore.recover' | 'bridge.catalog' | 'bridge.plan' | 'bridge.apply' | 'bridge.recover' | 'bridge.remove.plan' | 'bridge.remove.apply' | 'ssh.enrollment.status' | 'ssh.enrollment.inspect' | 'ssh.enrollment.apply' | 'nodeinstall.catalog' | 'nodeinstall.plan' | 'nodeinstall.apply' | 'nodeinstall.recover' | 'warp.status' | 'warp.check' | 'warp.plan' | 'warp.apply' | 'warp.recover' | 'subscriptionpage.status' | 'subscriptionpage.plan' | 'subscriptionpage.apply' | 'subscriptionpage.recover' | 'subscriptionrules.status' | 'subscriptionrules.plan' | 'subscriptionrules.apply' | 'subscriptionrules.recover' | 'telegram.status' | 'telegram.configure' | 'telegram.test' | 'telegram.send' | 'telegram.age.install' | 'telegram.proxy.save' | 'telegram.proxy.start' | 'telegram.proxy.stop' | 'telegram.proxy.remove' | 'telegram.proxy.test' | 'tunnels.management.catalog' | 'tunnels.management.plan' | 'tunnels.management.apply' | 'tunnels.management.status' | 'tunnels.management.disable' | 'tunnels.management.firewall.plan' | 'tunnels.management.firewall.apply' | 'tunnels.management.firewall.rollback' | 'tunnels.management.check' | 'tunnels.management.enable.plan' | 'tunnels.management.enable.apply' | 'tunnels.management.disable.plan' | 'tunnels.management.disable.apply' | 'tunnels.management.delete.plan' | 'tunnels.management.delete.apply' | 'tunnels.management.rollback' | 'tunnels.management.mode.get' | 'tunnels.management.mode.set' | 'tunnels.cascade.catalog' | 'tunnels.cascade.plan' | 'tunnels.cascade.apply' | 'tunnels.cascade.status' | 'tunnels.cascade.recover' | 'tunnels.cascade.remove.plan' | 'tunnels.cascade.remove.apply' | 'tunnels.cascade.jump.plan' | 'tunnels.cascade.jump.apply' | 'tunnels.direct.catalog' | 'tunnels.direct.plan' | 'tunnels.direct.apply' | 'tunnels.direct.status' | 'tunnels.direct.recover' | 'tunnels.direct.remove.plan' | 'tunnels.direct.remove.apply' | 'cdn4g.catalog' | 'cdn4g.plan' | 'cdn4g.apply' | 'cdn4g.status' | 'cdn4g.recover' | 'cdn4g.remove.plan' | 'cdn4g.remove.apply' | 'inboundtemplate.catalog' | 'inboundtemplate.inspect' | 'inboundtemplate.plan' | 'inboundtemplate.apply' | 'inboundtemplate.status' | 'inboundtemplate.recover' | 'inboundtemplate.remove.plan' | 'inboundtemplate.remove.apply'
export type Data = Record<string, unknown>
export const parseSection = (value: string | null): Section =>
    sections.includes(value as Section) ? value as Section : 'components'

export const asRecord = (value: unknown): Data => value && typeof value === 'object' && !Array.isArray(value) ? value as Data : {}
export const asRows = (value: unknown): Data[] => Array.isArray(value) ? value.slice(0, 250).map(asRecord).filter(row => Object.keys(row).length > 0) : []
export const safeLabel = (value: unknown): string => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 160) : typeof value === 'number' && Number.isFinite(value) ? String(value) : ''
const allowedActions = new Set<string>([...Object.values(statusActions), ...operationActions, 'certificates.catalog', 'certificates.plan', 'certificates.apply', 'certificates.recover', 'netbird.setup.catalog', 'netbird.setup.plan', 'netbird.setup.apply', 'netbird.setup.status', 'netbird.setup.recover', 'netbird.setup.disconnect', 'netbird.setup.token.status', 'netbird.setup.token.set', 'capabilities', 'job.status', 'backup.list', 'backup.restore.status', 'backup.restore.plan', 'backup.restore.cache.plan', 'backup.restore.apply', 'backup.restore.recover', 'bridge.catalog', 'bridge.plan', 'bridge.apply', 'bridge.recover', 'bridge.remove.plan', 'bridge.remove.apply', 'ssh.enrollment.status', 'ssh.enrollment.inspect', 'ssh.enrollment.apply', 'nodeinstall.catalog', 'nodeinstall.plan', 'nodeinstall.apply', 'nodeinstall.recover', 'warp.status', 'warp.check', 'warp.plan', 'warp.apply', 'warp.recover', 'subscriptionpage.status', 'subscriptionpage.plan', 'subscriptionpage.apply', 'subscriptionpage.recover', 'subscriptionrules.status', 'subscriptionrules.plan', 'subscriptionrules.apply', 'subscriptionrules.recover', 'telegram.status', 'telegram.configure', 'telegram.test', 'telegram.send', 'telegram.age.install', 'telegram.proxy.save', 'telegram.proxy.start', 'telegram.proxy.stop', 'telegram.proxy.remove', 'telegram.proxy.test', 'tunnels.management.catalog', 'tunnels.management.plan', 'tunnels.management.apply', 'tunnels.management.status', 'tunnels.management.disable', 'tunnels.management.firewall.plan', 'tunnels.management.firewall.apply', 'tunnels.management.firewall.rollback', 'tunnels.management.check', 'tunnels.management.enable.plan', 'tunnels.management.enable.apply', 'tunnels.management.disable.plan', 'tunnels.management.disable.apply', 'tunnels.management.delete.plan', 'tunnels.management.delete.apply', 'tunnels.management.rollback', 'tunnels.management.mode.get', 'tunnels.management.mode.set', 'tunnels.cascade.catalog', 'tunnels.cascade.plan', 'tunnels.cascade.apply', 'tunnels.cascade.status', 'tunnels.cascade.recover', 'tunnels.cascade.remove.plan', 'tunnels.cascade.remove.apply', 'tunnels.cascade.jump.plan', 'tunnels.cascade.jump.apply', 'tunnels.direct.catalog', 'tunnels.direct.plan', 'tunnels.direct.apply', 'tunnels.direct.status', 'tunnels.direct.recover', 'tunnels.direct.remove.plan', 'tunnels.direct.remove.apply', 'cdn4g.catalog', 'cdn4g.plan', 'cdn4g.apply', 'cdn4g.status', 'cdn4g.recover', 'cdn4g.remove.plan', 'cdn4g.remove.apply', 'inboundtemplate.catalog', 'inboundtemplate.inspect', 'inboundtemplate.plan', 'inboundtemplate.apply', 'inboundtemplate.status', 'inboundtemplate.recover', 'inboundtemplate.remove.plan', 'inboundtemplate.remove.apply'])
export const parseCapabilities = (value: unknown): Set<Action> => {
    const result = asRecord(value)
    return new Set(Array.isArray(result.supportedActions) ? result.supportedActions.filter((a): a is Action => typeof a === 'string' && allowedActions.has(a)) : [])
}

export function isBackupId(id: unknown): id is string {
    return typeof id === 'string' && /^rwx-\d{8}T\d{6}Z-[a-f0-9]{12}\.tar\.gz$/.test(id)
}
export const isRestorePlanId = (id: unknown): id is string => typeof id === 'string' && /^[a-f0-9]{16}$(?![\s\S])/.test(id)
export const isRestoreSha256 = (id: unknown): id is string => typeof id === 'string' && /^[a-f0-9]{64}$(?![\s\S])/.test(id)
export type PendingRestore = { backupId: string; restorePlanId: string }
export function parsePendingRestore(value: unknown): PendingRestore | null {
    const row=asRecord(value)
    return Object.keys(row).length===2 && isBackupId(row.backupId) && isRestorePlanId(row.restorePlanId)
        ? {backupId:row.backupId,restorePlanId:row.restorePlanId} : null
}
export function restoreApplyPayload(supported: Set<Action>, plan: unknown, selected: unknown): {backupId:string;sha256:string;restorePlanId:string} | null {
    const row=asRecord(plan)
    if (!supported.has('backup.restore.apply') || !isBackupId(selected) || row.backupId!==selected || row.status!=='ok'
        || row.archiveSha256Verified!==true || row.manifestValid!==true || row.tocListed!==true || row.samePostgresMajor!==true
        || row.sameConfigDatabaseCandidate!==true || row.restoreRehearsed!==true || row.applyEnabled!==true
        || !isRestoreSha256(row.sha256) || !isRestorePlanId(row.restorePlanId)) return null
    return {backupId:selected,sha256:row.sha256,restorePlanId:row.restorePlanId}
}
export function restoreStatusMatches(value:unknown,pending:PendingRestore):boolean {
    const row=asRecord(value)
    return row.restorePlanId===pending.restorePlanId && (!Object.hasOwn(row,'backupId') || row.backupId===pending.backupId)
}
const restoreFinishedPhases = new Set(['completed','rolled_back','stage_failed','stage_abandoned','input_aborted','request_refused','plan_expired_no_operation'])
export function canClearPendingRestore(value:unknown,pending:PendingRestore):boolean {
    const row=asRecord(value)
    return restoreStatusMatches(row,pending) && typeof row.lastRestorePhase==='string' && restoreFinishedPhases.has(row.lastRestorePhase)
        && row.recoveryRequired!==true && row.jobState!=='queued' && row.jobState!=='running'
        && row.reason!=='possible_external_writes_manual_review'
}
export function restoreRecoveryPayload(supported:Set<Action>,value:unknown): {restorePlanId:string} | null {
    const row=asRecord(value)
    const phase=row.lastRestorePhase
    if (!supported.has('backup.restore.recover') || row.activeOperation!==true || row.recoveryRequired!==true
        || !isRestorePlanId(row.restorePlanId) || typeof phase!=='string' || restoreFinishedPhases.has(phase)
        || ['queued','starting','preparing_input','submission_unknown','plan_not_submitted'].includes(phase)
        || row.jobState==='queued' || row.jobState==='running' || row.reason==='possible_external_writes_manual_review') return null
    return {restorePlanId:row.restorePlanId}
}

export function backupDownloadPath(id: unknown): string | null {
    return isBackupId(id) ? `/api/maintenance/download/${encodeURIComponent(id)}` : null
}

export function componentRestartPayload(row: Data): { id: string; name: string } | null {
    const { name, id, restartAllowed } = row
    if (restartAllowed !== true || typeof name !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,80}$/.test(name) || typeof id !== 'string' || !/^[a-f0-9]{64}$/.test(id)) return null
    return { name, id }
}

export const automationNames = ['backup_daily','checker_monitor','component_monitor','netbird_monitor','ipv6_monitor','certificate_monitor','update_monitor'] as const
export type AutomationName = (typeof automationNames)[number]
export function automationPayload(row: Data, enabled: boolean): { name: AutomationName; enabled: boolean } | null {
    if (!automationNames.includes(row.name as AutomationName) || typeof row.enabled !== 'boolean') return null
    return { name: row.name as AutomationName, enabled }
}

export const isValidRetention = (keep: unknown): keep is number => typeof keep === 'number' && Number.isInteger(keep) && keep >= 1 && keep <= 90
export const isJobId = (id: unknown): id is string => typeof id === 'string' && /^[a-f0-9]{32}$/.test(id)
export const isManualResult = (result: unknown) => asRecord(result).manualRequired === true || asRecord(result).status === 'manual_required'
export function parseJob(value: unknown): {state:'queued'|'running'|'succeeded'|'failed'; result?:unknown; error?:string} | null {
    const job=asRecord(value)
    if (job.state !== 'queued' && job.state !== 'running' && job.state !== 'succeeded' && job.state !== 'failed') return null
    return typeof job.error === 'string' ? { state: job.state, result: job.result, error: job.error } : { state: job.state, result: job.result }
}

export function formatSize(value: unknown): string {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return '—'
    const units = ['B','KiB','MiB','GiB','TiB']; let size = value; let unit = 0
    while(size >= 1024 && unit < units.length - 1) { size /= 1024; unit++ }
    return `${size.toFixed(unit > 0 ? 1 : 0)} ${units[unit]}`
}

// The daemon queues even read-only status queries. Poll each existing job rather than repeatedly submitting the action.
export async function resolveQueuedResult(
    initial: unknown,
    read: (id: string, signal?: AbortSignal) => Promise<unknown>,
    wait: (signal?: AbortSignal) => Promise<void>,
    signal?: AbortSignal,
    maxPolls = 300
): Promise<unknown> {
    const record = asRecord(initial)
    if (!Object.hasOwn(record, 'jobId')) return initial
    if (!isJobId(record.jobId)) throw new Error('maintenance.invalid_job')
    const id = record.jobId
    for (let i=0; i<maxPolls; i++) {
        signal?.throwIfAborted()
        await wait(signal)
        signal?.throwIfAborted()
        const current=parseJob(await read(id,signal))
        signal?.throwIfAborted()
        if(!current||current.state==='failed') throw new Error((current && current.error && current.error.trim()) || 'maintenance.status_failed')
        if(current.state==='succeeded') return current.result
    }
    throw new Error('maintenance.status_timeout')
}
