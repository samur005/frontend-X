export type BridgeForm = {
    entryUuid: string
    exitUuid: string
    sourceHostUuid: string
    clientPort: string | number
    bridgePort: string | number
    mode: 'direct' | 'bridge'
    remark: string
    squadUuids: string[]
}
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
export const bridgeJobId = (id: unknown): id is string => typeof id === 'string' && /^[a-f0-9]{32}$(?![\s\S])/.test(id)
const port = (p: number | string) => typeof p === 'number' && Number.isInteger(p) && p >= 1024 && p <= 65535 && p !== 2222
export function isBridgeFormValid(form: BridgeForm): boolean {
    return uuid.test(form.entryUuid) && uuid.test(form.exitUuid) && form.entryUuid !== form.exitUuid &&
        uuid.test(form.sourceHostUuid) && port(form.clientPort) && port(form.bridgePort) &&
        ['direct', 'bridge'].includes(form.mode) && !!form.remark.trim() && form.remark.length <= 100 && !/[\u0000-\u001f\u007f]/.test(form.remark) &&
        form.squadUuids.length > 0 && form.squadUuids.length <= 32 && new Set(form.squadUuids).size === form.squadUuids.length && form.squadUuids.every(s => uuid.test(s))
}
