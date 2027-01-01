import { asRecord, asRows, safeLabel, type Data } from '@pages/dashboard/maintenance/maintenance.model'

export const CDN4G_DEFAULT_PORT = 2053
export const CDN4G_DEFAULT_PATH = '/static/media/live/segment0.ts'

export interface ICdn4gNodeItem {
    uuid: string
    name: string
    address: string
    countryCode: string
    isConnected: boolean
    isDisabled: boolean
    profileUuid: string | null
    sshEnrolled: boolean
}

export interface ICdn4gSquadItem {
    uuid: string
    name: string
}

export interface ICdn4gPendingOp {
    operationId: string
    status: string
    remark: string
    cdnDomain: string
    nodeName: string
}

export interface ICdn4gManagedOp {
    operationId: string
    remark: string
    tag: string
    cdnDomain: string
    originPort: number
    path: string
    nodeUuid: string
    nodeName: string
    profileUuid: string
    hostUuid: string
    verificationStatus: 'verified' | 'origin_ok_cdn_unconfirmed' | 'unknown'
    verificationWarning: string | null
}

export interface ICdn4gCatalog {
    nodes: ICdn4gNodeItem[]
    squads: ICdn4gSquadItem[]
    notice: string
    pendingOperations: ICdn4gPendingOp[]
    managedOperations: ICdn4gManagedOp[]
}

export interface ICdn4gFormValues {
    nodeUuid: string
    profileUuid: string
    countryLabel: string
    cdnDomain: string
    originPort: number | string
    path: string
    tag: string
    remark: string
    squadUuids: string[]
    nginxTarget?: string
}

export interface ICdn4gPlanResult {
    planId: string
    expiresAt: number
    notice: string
    checks: string[]
    summary: {
        nodeName: string
        nodeIp: string
        profileName: string
        tag: string
        remark: string
        cdnDomain: string
        resolvedCdnIps: string[]
        originPort: number
        path: string
        locationPrefix: string
        nginxFile: string
        nginxAction: 'add_location' | 'reuse_existing' | 'create_server'
        nginxRuntime?: string
        nginxServerName?: string
        nginxChoice?: string
        nginxReason?: string
        nginxCandidates?: { id: string; file: string; runtime: string; serverNames: string[]; hasLive?: boolean }[]
        squads: ICdn4gSquadItem[]
    }
}

export interface ICdn4gApplyResult {
    operationId: string
    status: string
    remark: string
    tag: string
    hostUuid: string
    cdnDomain: string
    originPort: number
    path: string
    verificationStatus: 'verified' | 'origin_ok_cdn_unconfirmed'
    originProbeOk: boolean
    originEgressIp: string | null
    cdnProbeOk: boolean
    cdnEgressIp: string | null
    verificationWarning: string | null
}

export interface ICdn4gRemovePlanResult {
    planId: string
    operationId: string
    remark: string
    tag: string
    cdnDomain: string
    items: string[]
}

const FQDN_PART = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/
const PATH_RE = /^\/[A-Za-z0-9/_.-]{1,126}$/
const TAG_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{1,62}$/

export function isValidCdnDomain(value: string): boolean {
    const clean = value.trim().toLowerCase()
    if (clean.length < 3 || clean.length > 253 || !clean.includes('.') || /^[0-9.]+$/.test(clean)) {
        return false
    }
    if (['.localhost', '.local', '.internal', '.test', '.invalid', '.example', '.onion'].some((s) => clean.endsWith(s))) {
        return false
    }
    const parts = clean.split('.')
    return /[a-z]/.test(parts[parts.length - 1]) && parts.every((p) => FQDN_PART.test(p))
}

export function validateCdn4gForm(values: ICdn4gFormValues): string[] {
    const errors: string[] = []
    if (!values.nodeUuid) errors.push('Выберите ноду.')
    if (!values.profileUuid) errors.push('Не выбран профиль конфигурации.')
    if (!values.countryLabel.trim()) errors.push('Укажите название страны/локации (например, 🇫🇮 Финляндия).')
    if (!isValidCdnDomain(values.cdnDomain)) {
        errors.push('Укажите корректный CDN-домен (например, cdn.example.com).')
    }
    const port = typeof values.originPort === 'number' ? values.originPort : Number(values.originPort)
    if (!Number.isInteger(port) || port < 1024 || port > 65535) {
        errors.push('Порт origin должен быть целым числом от 1024 до 65535.')
    }
    const path = values.path.trim()
    if (!PATH_RE.test(path) || path.includes('..') || path.includes('//')) {
        errors.push('Путь XHTTP должен начинаться с / и не содержать "..".')
    }
    if (values.tag.trim() && !TAG_RE.test(values.tag.trim())) {
        errors.push('Тег инбаунда может содержать только латиницу, цифры, _, ., -.')
    }
    if (!values.squadUuids.length) {
        errors.push('Выберите хотя бы один сквад для добавления хоста в подписку.')
    }
    return errors
}

export function buildCdn4gPlanPayload(values: ICdn4gFormValues): Data {
    const port = typeof values.originPort === 'number' ? values.originPort : Number(values.originPort)
    const payload: Data = {
        nodeUuid: values.nodeUuid,
        profileUuid: values.profileUuid,
        countryLabel: values.countryLabel.trim(),
        cdnDomain: values.cdnDomain.trim().toLowerCase(),
        originPort: port,
        path: values.path.trim() || CDN4G_DEFAULT_PATH,
        squadUuids: values.squadUuids
    }
    if (values.tag.trim()) payload.tag = values.tag.trim()
    if (values.remark.trim()) payload.remark = values.remark.trim()
    if (values.nginxTarget && values.nginxTarget.trim()) payload.nginxTarget = values.nginxTarget.trim()
    return payload
}

export function parseCdn4gCatalog(raw: unknown): ICdn4gCatalog {
    const rec = asRecord(raw)
    const nodes: ICdn4gNodeItem[] = asRows(rec.nodes).map((n) => ({
        uuid: safeLabel(n.uuid),
        name: safeLabel(n.name),
        address: safeLabel(n.address),
        countryCode: safeLabel(n.countryCode),
        isConnected: n.isConnected === true,
        isDisabled: n.isDisabled === true,
        profileUuid: typeof n.profileUuid === 'string' ? n.profileUuid : null,
        sshEnrolled: n.sshEnrolled === true
    }))
    const squads: ICdn4gSquadItem[] = asRows(rec.squads).map((s) => ({
        uuid: safeLabel(s.uuid),
        name: safeLabel(s.name)
    }))
    const pendingOperations: ICdn4gPendingOp[] = asRows(rec.pendingOperations).map((o) => ({
        operationId: safeLabel(o.operationId),
        status: safeLabel(o.status),
        remark: safeLabel(o.remark),
        cdnDomain: safeLabel(o.cdnDomain),
        nodeName: safeLabel(o.nodeName)
    }))
    const managedOperations: ICdn4gManagedOp[] = asRows(rec.managedOperations).map((o) => ({
        operationId: safeLabel(o.operationId),
        remark: safeLabel(o.remark),
        tag: safeLabel(o.tag),
        cdnDomain: safeLabel(o.cdnDomain),
        originPort: typeof o.originPort === 'number' ? o.originPort : CDN4G_DEFAULT_PORT,
        path: safeLabel(o.path),
        nodeUuid: safeLabel(o.nodeUuid),
        nodeName: safeLabel(o.nodeName),
        profileUuid: safeLabel(o.profileUuid),
        hostUuid: safeLabel(o.hostUuid),
        verificationStatus:
            o.verificationStatus === 'verified' || o.verificationStatus === 'origin_ok_cdn_unconfirmed'
                ? o.verificationStatus
                : 'unknown',
        verificationWarning: typeof o.verificationWarning === 'string' ? o.verificationWarning : null
    }))
    return {
        nodes,
        squads,
        notice: safeLabel(rec.notice),
        pendingOperations,
        managedOperations
    }
}