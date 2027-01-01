import type { Data } from '@pages/dashboard/maintenance/maintenance.model'
import type { TInboundTemplateId, TSsClassicMethod } from '@shared/utils/xray-inbound'

export interface IInboundTemplateNode {
    uuid: string
    name: string
    address: string
    countryCode: string
    isConnected: boolean
    isDisabled: boolean
    profileUuid: string | null
    sshEnrolled: boolean
}

export interface IInboundTemplateSquad {
    uuid: string
    name: string
}

export interface IInboundTemplatePendingOp {
    operationId: string
    templateId: string
    status: string
    remark: string
    tag: string
    createdAt?: number
}

export interface IInboundTemplateManagedOp {
    operationId: string
    templateId: string
    remark: string
    tag: string
    hostUuid: string
    hostAddress: string
    hostPort: number
    nodeNames: string[]
    egressIp?: string
    createdAt?: number
}

export interface IInboundTemplateCatalog {
    nodes: IInboundTemplateNode[]
    squads: IInboundTemplateSquad[]
    pendingOperations: IInboundTemplatePendingOp[]
    managedOperations: IInboundTemplateManagedOp[]
}

export interface INodeCertInfo {
    certificateFile: string
    keyFile: string
    domains: string[]
    notAfter: string
    valid: boolean
    source: string
}

export interface INodeInspectResult {
    nodeUuid: string
    nodeName: string
    nodeAddress: string
    certificates: INodeCertInfo[]
    nginxFile: string | null
    nginxServerName: string
    nginxHttp2: boolean
    ufwStatus: string
}

export interface IInboundTemplateFullFormValues {
    templateId: TInboundTemplateId
    profileUuid: string
    nodeUuids: string[]
    squadUuids: string[]
    port: number
    tag: string
    remark: string
    domain: string
    realityTarget: string
    serverNames: string[]
    realityPrivateKey: string
    shortIds: string[]
    certificateFile: string
    keyFile: string
    path: string
    xhttpMode: string
    hostHeader: string
    grpcServiceName: string
    ss2022Password: string
    ssClassicMethod: TSsClassicMethod
    fingerprint: string
    alpn: string
}

export interface IInboundTemplatePlanNodeSummary {
    uuid: string
    name: string
    egressIp: string
    ufwStatus: string
    ufwRulesNeeded: { port: number; proto: string }[]
    nginxAction: string
    nginxFile: string | null
    certValid: boolean | null
    certNotAfter: string
    realityReachable: boolean | null
}

export interface IInboundTemplatePlanResult {
    planId: string
    expiresAt: number
    templateId: TInboundTemplateId
    tag: string
    remark: string
    port: number
    hostAddress: string
    hostPort: number
    locationPrefix: string
    nodes: IInboundTemplatePlanNodeSummary[]
    squads: IInboundTemplateSquad[]
    actions: string[]
}

export interface IInboundTemplateApplyResult {
    operationId: string
    status: string
    templateId: TInboundTemplateId
    remark: string
    tag: string
    hostUuid: string
    inboundUuid: string
    hostAddress: string
    hostPort: number
    egressIp: string
    verified: boolean
}

export interface IInboundTemplateRemovePlanResult {
    planId: string
    operationId: string
    expiresAt: number
    templateId: string
    remark: string
    tag: string
    items: string[]
}

const DOMAIN_RE = /^(?=.{1,253}$)(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/
const PATH_RE = /^\/[A-Za-z0-9/_.-]{0,126}$/
const GRPC_RE = /^[A-Za-z0-9_.-]{1,64}$/
const CERT_PATH_RE = /^\/(?:etc|var|opt|root)\/[A-Za-z0-9_./-]{1,240}$/
const HOST_PORT_RE = /^[A-Za-z0-9.-]{1,253}:[0-9]{1,5}$/
const TAG_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{1,62}$/

export const NGINX_FRONTED_TEMPLATES = new Set<TInboundTemplateId>([
    'vless-ws',
    'vless-grpc',
    'vless-xhttp',
    'vless-httpupgrade',
    'trojan-ws'
])

export const CERT_REQUIRED_TEMPLATES = new Set<TInboundTemplateId>([
    'vless-tcp-tls',
    'trojan-tcp-tls',
    'hysteria2'
])

export const REALITY_TEMPLATES = new Set<TInboundTemplateId>([
    'vless-tcp-reality',
    'vless-xhttp-reality',
    'trojan-reality'
])

export interface IFullCycleTemplateMeta {
    id: TInboundTemplateId
    tagPrefix: string
    defaultPort: number
    path: boolean
    grpcServiceName: boolean
    ss2022: boolean
    ssClassic: boolean
}

export const FULL_CYCLE_TEMPLATES: IFullCycleTemplateMeta[] = [
    { id: 'vless-tcp-reality', tagPrefix: 'VLESS-REALITY', defaultPort: 443, path: false, grpcServiceName: false, ss2022: false, ssClassic: false },
    { id: 'vless-xhttp-reality', tagPrefix: 'VLESS-XHTTP-REALITY', defaultPort: 443, path: true, grpcServiceName: false, ss2022: false, ssClassic: false },
    { id: 'vless-tcp-tls', tagPrefix: 'VLESS-TLS', defaultPort: 443, path: false, grpcServiceName: false, ss2022: false, ssClassic: false },
    { id: 'vless-ws', tagPrefix: 'VLESS-WS', defaultPort: 10080, path: true, grpcServiceName: false, ss2022: false, ssClassic: false },
    { id: 'vless-grpc', tagPrefix: 'VLESS-GRPC', defaultPort: 10081, path: false, grpcServiceName: true, ss2022: false, ssClassic: false },
    { id: 'vless-xhttp', tagPrefix: 'VLESS-XHTTP', defaultPort: 10082, path: true, grpcServiceName: false, ss2022: false, ssClassic: false },
    { id: 'vless-httpupgrade', tagPrefix: 'VLESS-HTTPUPGRADE', defaultPort: 10083, path: true, grpcServiceName: false, ss2022: false, ssClassic: false },
    { id: 'trojan-tcp-tls', tagPrefix: 'TROJAN-TLS', defaultPort: 443, path: false, grpcServiceName: false, ss2022: false, ssClassic: false },
    { id: 'trojan-reality', tagPrefix: 'TROJAN-REALITY', defaultPort: 443, path: false, grpcServiceName: false, ss2022: false, ssClassic: false },
    { id: 'trojan-ws', tagPrefix: 'TROJAN-WS', defaultPort: 10084, path: true, grpcServiceName: false, ss2022: false, ssClassic: false },
    { id: 'shadowsocks-2022', tagPrefix: 'SHADOWSOCKS-2022', defaultPort: 10085, path: false, grpcServiceName: false, ss2022: true, ssClassic: false },
    { id: 'shadowsocks-classic', tagPrefix: 'SHADOWSOCKS', defaultPort: 10086, path: false, grpcServiceName: false, ss2022: false, ssClassic: true },
    { id: 'hysteria2', tagPrefix: 'HYSTERIA2', defaultPort: 443, path: false, grpcServiceName: false, ss2022: false, ssClassic: false }
]

export function getTemplateMeta(templateId: TInboundTemplateId): IFullCycleTemplateMeta {
    return FULL_CYCLE_TEMPLATES.find((t) => t.id === templateId) ?? FULL_CYCLE_TEMPLATES[0]
}

export function createDefaultFullCycleValues(
    templateId: TInboundTemplateId,
    profileUuid: string
): IInboundTemplateFullFormValues {
    const meta = getTemplateMeta(templateId)
    return {
        templateId,
        profileUuid,
        nodeUuids: [],
        squadUuids: [],
        port: meta.defaultPort,
        tag: '',
        remark: '',
        domain: '',
        realityTarget: 'www.google.com:443',
        serverNames: ['www.google.com'],
        realityPrivateKey: '',
        shortIds: [],
        certificateFile: '',
        keyFile: '',
        path: meta.path ? '/xrpc' : '',
        xhttpMode: 'auto',
        hostHeader: '',
        grpcServiceName: meta.grpcServiceName ? 'grpc' : '',
        ss2022Password: '',
        ssClassicMethod: 'chacha20-ietf-poly1305',
        fingerprint: templateId === 'hysteria2' || meta.ss2022 || meta.ssClassic ? '' : 'chrome',
        alpn: templateId === 'hysteria2' ? 'h3' : templateId === 'vless-grpc' ? 'h2' : ''
    }
}

export function validateInboundTemplateForm(v: IInboundTemplateFullFormValues): string[] {
    const errors: string[] = []
    const meta = getTemplateMeta(v.templateId)

    if (!v.nodeUuids.length) errors.push('Выберите хотя бы одну ноду.')
    if (!v.squadUuids.length) errors.push('Выберите хотя бы один сквад подписки.')
    if (!Number.isInteger(v.port) || v.port < 1 || v.port > 65535) {
        errors.push('Порт должен быть целым числом от 1 до 65535.')
    }
    if (v.tag.trim() && !TAG_RE.test(v.tag.trim())) {
        errors.push('Некорректный тег инбаунда (латиница, цифры, ., _, -).')
    }
    if (v.remark.trim().length > 80) {
        errors.push('Название хоста не должно превышать 80 символов.')
    }
    if (v.domain.trim() && !DOMAIN_RE.test(v.domain.trim())) {
        errors.push('Некорректный домен (FQDN).')
    }

    if (CERT_REQUIRED_TEMPLATES.has(v.templateId)) {
        if (!v.domain.trim()) errors.push('Для TLS / Hysteria2 укажите домен.')
        if (!CERT_PATH_RE.test(v.certificateFile.trim()) || v.certificateFile.includes('..')) {
            errors.push('Укажите корректный путь к сертификату (например /etc/letsencrypt/live/.../fullchain.pem).')
        }
        if (!CERT_PATH_RE.test(v.keyFile.trim()) || v.keyFile.includes('..')) {
            errors.push('Укажите корректный путь к приватному ключу (например /etc/letsencrypt/live/.../privkey.pem).')
        }
    }

    if (REALITY_TEMPLATES.has(v.templateId)) {
        if (!HOST_PORT_RE.test(v.realityTarget.trim())) {
            errors.push('Укажите Reality target в формате host:port (например www.google.com:443).')
        }
        const sns = v.serverNames.map((s) => s.trim()).filter(Boolean)
        if (!sns.length || sns.some((s) => !DOMAIN_RE.test(s))) {
            errors.push('Укажите хотя бы один корректный SNI в serverNames.')
        }
    }

    if (meta.path) {
        const p = v.path.trim()
        if (!p || !PATH_RE.test(p) || p.includes('..') || p.includes('//')) {
            errors.push('Укажите корректный путь транспорта (начинается с /).')
        }
    }

    if (meta.grpcServiceName) {
        if (!GRPC_RE.test(v.grpcServiceName.trim())) {
            errors.push('Укажите корректное имя gRPC-сервиса.')
        }
    }

    return errors
}

export function buildInboundTemplatePlanPayload(v: IInboundTemplateFullFormValues): Data {
    const meta = getTemplateMeta(v.templateId)
    const payload: Data = {
        templateId: v.templateId,
        profileUuid: v.profileUuid,
        nodeUuids: v.nodeUuids,
        squadUuids: v.squadUuids,
        port: v.port
    }
    if (v.tag.trim()) payload.tag = v.tag.trim()
    if (v.remark.trim()) payload.remark = v.remark.trim()
    if (v.domain.trim()) payload.domain = v.domain.trim().toLowerCase()

    if (REALITY_TEMPLATES.has(v.templateId)) {
        payload.realityTarget = v.realityTarget.trim()
        payload.serverNames = v.serverNames.map((s) => s.trim()).filter(Boolean)
        if (v.realityPrivateKey.trim()) payload.realityPrivateKey = v.realityPrivateKey.trim()
        if (v.shortIds.length) payload.shortIds = v.shortIds.map((s) => s.trim()).filter(Boolean)
    }
    if (CERT_REQUIRED_TEMPLATES.has(v.templateId)) {
        payload.certificateFile = v.certificateFile.trim()
        payload.keyFile = v.keyFile.trim()
    }
    if (meta.path) {
        payload.path = v.path.trim()
        if (v.templateId === 'vless-xhttp' || v.templateId === 'vless-xhttp-reality') {
            payload.xhttpMode = v.xhttpMode || 'auto'
        }
        if (v.hostHeader.trim()) payload.hostHeader = v.hostHeader.trim().toLowerCase()
    }
    if (meta.grpcServiceName) {
        payload.grpcServiceName = v.grpcServiceName.trim()
    }
    if (v.templateId === 'shadowsocks-2022' && v.ss2022Password.trim()) {
        payload.ss2022Password = v.ss2022Password.trim()
    }
    if (v.templateId === 'shadowsocks-classic') {
        payload.ssClassicMethod = v.ssClassicMethod
    }
    if (v.fingerprint.trim()) payload.fingerprint = v.fingerprint.trim()
    if (v.alpn.trim()) payload.alpn = v.alpn.trim()
    return payload
}

export function parseInboundTemplateCatalog(raw: unknown): IInboundTemplateCatalog {
    const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
    return {
        nodes: Array.isArray(obj.nodes) ? (obj.nodes as IInboundTemplateNode[]) : [],
        squads: Array.isArray(obj.squads) ? (obj.squads as IInboundTemplateSquad[]) : [],
        pendingOperations: Array.isArray(obj.pendingOperations)
            ? (obj.pendingOperations as IInboundTemplatePendingOp[])
            : [],
        managedOperations: Array.isArray(obj.managedOperations)
            ? (obj.managedOperations as IInboundTemplateManagedOp[])
            : []
    }
}

export function parseInboundTemplateInspect(raw: unknown): INodeInspectResult {
    const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
    return {
        nodeUuid: String(obj.nodeUuid ?? ''),
        nodeName: String(obj.nodeName ?? ''),
        nodeAddress: String(obj.nodeAddress ?? ''),
        certificates: Array.isArray(obj.certificates) ? (obj.certificates as INodeCertInfo[]) : [],
        nginxFile: typeof obj.nginxFile === 'string' ? obj.nginxFile : null,
        nginxServerName: typeof obj.nginxServerName === 'string' ? obj.nginxServerName : '',
        nginxHttp2: Boolean(obj.nginxHttp2),
        ufwStatus: typeof obj.ufwStatus === 'string' ? obj.ufwStatus : 'unknown'
    }
}
