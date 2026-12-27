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
export type Action = Operation | StatusAction | 'capabilities' | 'job.status' | 'backup.list' | 'bridge.catalog' | 'bridge.plan' | 'bridge.apply' | 'bridge.recover' | 'ssh.enrollment.status' | 'ssh.enrollment.inspect' | 'ssh.enrollment.apply' | 'nodeinstall.catalog' | 'nodeinstall.plan' | 'nodeinstall.apply' | 'nodeinstall.recover'
export type Data = Record<string, unknown>
export const parseSection = (value: string | null): Section =>
    sections.includes(value as Section) ? value as Section : 'components'

export const asRecord = (value: unknown): Data => value && typeof value === 'object' && !Array.isArray(value) ? value as Data : {}
export const asRows = (value: unknown): Data[] => Array.isArray(value) ? value.slice(0, 250).map(asRecord).filter(row => Object.keys(row).length > 0) : []
export const safeLabel = (value: unknown): string => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 160) : typeof value === 'number' && Number.isFinite(value) ? String(value) : ''
const allowedActions = new Set<string>([...Object.values(statusActions), ...operationActions, 'capabilities', 'job.status', 'backup.list', 'bridge.catalog', 'bridge.plan', 'bridge.apply', 'bridge.recover', 'ssh.enrollment.status', 'ssh.enrollment.inspect', 'ssh.enrollment.apply', 'nodeinstall.catalog', 'nodeinstall.plan', 'nodeinstall.apply', 'nodeinstall.recover'])
export const parseCapabilities = (value: unknown): Set<Action> => {
    const result = asRecord(value)
    return new Set(Array.isArray(result.supportedActions) ? result.supportedActions.filter((a): a is Action => typeof a === 'string' && allowedActions.has(a)) : [])
}

export function isBackupId(id: unknown): id is string {
    return typeof id === 'string' && /^rwx-\d{8}T\d{6}Z-[a-f0-9]{12}\.tar\.gz$/.test(id)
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
export function parseJob(value: unknown): {state:'queued'|'running'|'succeeded'|'failed'; result?:unknown} | null {
    const job=asRecord(value)
    if (job.state !== 'queued' && job.state !== 'running' && job.state !== 'succeeded' && job.state !== 'failed') return null
    return { state: job.state, result: job.result }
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
        if(!current||current.state==='failed') throw new Error('maintenance.status_failed')
        if(current.state==='succeeded') return current.result
    }
    throw new Error('maintenance.status_timeout')
}
