import { instance } from '@shared/api/axios'
import { asRecord, backupDownloadPath, resolveQueuedResult, type StatusAction, type Action, type Data } from './maintenance.model'

// The backend authorizes each operation and validates fields again. Never include
// arbitrary commands, URL paths or raw logs. Only the explicitly validated SSH/NetBird setup actions accept bounded one-time credentials; callers clear them.
export async function executeMaintenance(action: Action, payload: Data = {}, confirm = false, signal?: AbortSignal): Promise<unknown> {
    const response = await instance.post('/api/maintenance/execute', { action, payload, confirm }, { signal, timeout: 25000 })
    const envelope = asRecord(response.data)
    // Nest's response interceptor may wrap controller results in `response`.
    const value = typeof envelope.ok === 'boolean' ? envelope : asRecord(envelope.response)
    if (value.ok !== true) throw new Error('maintenance.operation_failed')
    return value.result
}

export async function downloadBackup(id: unknown): Promise<void> {
    const path = backupDownloadPath(id)
    if (!path || typeof id !== 'string') throw new Error('maintenance.invalid_backup')
    const { data } = await instance.get<Blob>(path, { responseType: 'blob', timeout: 180000 })
    if (!(data instanceof Blob) || !data.size || /json|text\/html|text\/plain/i.test(data.type)) throw new Error('maintenance.download_failed')
    const url = URL.createObjectURL(data)
    try {
        const link = document.createElement('a')
        link.href = url
        link.download = id
        link.rel = 'noopener'
        document.body.appendChild(link)
        link.click()
        link.remove()
    } finally {
        window.setTimeout(() => URL.revokeObjectURL(url), 30000)
    }
}

const pollDelay = (signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
    if(signal?.aborted) {reject(signal.reason);return}
    const stop=()=>{clearTimeout(timer);signal?.removeEventListener('abort',stop);reject(signal?.reason)}
    const timer=setTimeout(()=>{signal?.removeEventListener('abort',stop);resolve()},1000)
    signal?.addEventListener('abort',stop,{once:true})
})
export async function getMaintenanceStatus(action: StatusAction, signal?: AbortSignal): Promise<unknown> {
    return resolveQueuedResult(await executeMaintenance(action,{},false,signal),
        (id,jobSignal)=>executeMaintenance('job.status',{id},false,jobSignal),pollDelay,signal)
}
