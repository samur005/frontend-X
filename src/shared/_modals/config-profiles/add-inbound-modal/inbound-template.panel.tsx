import {
    Alert,
    Badge,
    Button,
    Checkbox,
    Divider,
    Grid,
    Group,
    Loader,
    MultiSelect,
    NumberInput,
    Paper,
    Select,
    Stack,
    TagsInput,
    Text,
    TextInput
} from '@mantine/core'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { TbAlertTriangle, TbCheck, TbRefresh, TbRocket, TbTrash } from 'react-icons/tb'

import { executeMaintenance } from '@pages/dashboard/maintenance/maintenance.api'
import { resolveQueuedResult, type Action, type Data } from '@pages/dashboard/maintenance/maintenance.model'
import {
    SS_CLASSIC_METHODS,
    type TInboundTemplateId,
    type TSsClassicMethod,
    XHTTP_MODES
} from '@shared/utils/xray-inbound'

import {
    buildInboundTemplatePlanPayload,
    CERT_REQUIRED_TEMPLATES,
    createDefaultFullCycleValues,
    getTemplateMeta,
    type IInboundTemplateApplyResult,
    type IInboundTemplateCatalog,
    type IInboundTemplateFullFormValues,
    type IInboundTemplatePlanResult,
    type IInboundTemplateRemovePlanResult,
    type INodeInspectResult,
    NGINX_FRONTED_TEMPLATES,
    parseInboundTemplateCatalog,
    parseInboundTemplateInspect,
    REALITY_TEMPLATES,
    validateInboundTemplateForm
} from './inbound-template.model'

interface IProps {
    templateId: TInboundTemplateId
    profileUuid: string
    profileName: string
    onMutated?: () => void
}

const pollDelay = () => new Promise<void>((resolve) => setTimeout(resolve, 1000))

async function runMaintenanceJob(action: Action, payload: Data = {}, confirm = false): Promise<unknown> {
    const initial = await executeMaintenance(action, payload, confirm)
    return resolveQueuedResult(
        initial,
        (id) => executeMaintenance('job.status', { id }, false),
        pollDelay
    )
}

const FINGERPRINT_OPTIONS = ['chrome', 'firefox', 'safari', 'ios', 'android', 'edge', 'random', 'randomized']
const ALPN_OPTIONS = ['h3', 'h2', 'http/1.1', 'h2,http/1.1', 'h3,h2,http/1.1', 'h3,h2']

export function InboundTemplatePanel({ templateId, profileUuid, profileName, onMutated }: IProps) {
    const meta = getTemplateMeta(templateId)
    const needsCert = CERT_REQUIRED_TEMPLATES.has(templateId)
    const needsReality = REALITY_TEMPLATES.has(templateId)
    const needsNginx = NGINX_FRONTED_TEMPLATES.has(templateId)

    const [catalog, setCatalog] = useState<IInboundTemplateCatalog | null>(null)
    const [loadingCatalog, setLoadingCatalog] = useState(true)
    const [inspect, setInspect] = useState<INodeInspectResult | null>(null)
    const [inspecting, setInspecting] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const [values, setValues] = useState<IInboundTemplateFullFormValues>(() =>
        createDefaultFullCycleValues(templateId, profileUuid)
    )

    const [plan, setPlan] = useState<IInboundTemplatePlanResult | null>(null)
    const [confirmed, setConfirmed] = useState(false)
    const [busyAction, setBusyAction] = useState<string | null>(null)
    const [applyResult, setApplyResult] = useState<IInboundTemplateApplyResult | null>(null)

    const [removePlan, setRemovePlan] = useState<IInboundTemplateRemovePlanResult | null>(null)
    const [removeConfirmed, setRemoveConfirmed] = useState(false)

    // Reset template-specific fields when templateId changes while keeping selected nodes/squads
    useEffect(() => {
        setPlan(null)
        setConfirmed(false)
        setApplyResult(null)
        setError(null)
        setValues((prev) => {
            const next = createDefaultFullCycleValues(templateId, profileUuid)
            return {
                ...next,
                nodeUuids: prev.nodeUuids,
                squadUuids: prev.squadUuids,
                domain: prev.domain,
                certificateFile: prev.certificateFile,
                keyFile: prev.keyFile
            }
        })
    }, [templateId, profileUuid])

    const loadCatalog = useCallback(async () => {
        setLoadingCatalog(true)
        setError(null)
        try {
            const raw = await runMaintenanceJob('inboundtemplate.catalog')
            const parsed = parseInboundTemplateCatalog(raw)
            setCatalog(parsed)
            const matchingNodes = parsed.nodes
                .filter((n) => n.profileUuid === profileUuid && n.isConnected && !n.isDisabled && n.sshEnrolled)
                .map((n) => n.uuid)
            setValues((prev) => ({
                ...prev,
                profileUuid,
                nodeUuids: prev.nodeUuids.length ? prev.nodeUuids : matchingNodes.slice(0, 1),
                squadUuids: prev.squadUuids.length ? prev.squadUuids : parsed.squads.map((s) => s.uuid)
            }))
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Не удалось загрузить каталог шаблонов.')
        } finally {
            setLoadingCatalog(false)
        }
    }, [profileUuid])

    useEffect(() => {
        void loadCatalog()
    }, [loadCatalog])

    const primaryNodeUuid = values.nodeUuids[0] ?? ''

    // Inspect primary node for existing certs & nginx server_name when relevant
    useEffect(() => {
        if (!primaryNodeUuid || (!needsCert && !needsNginx)) {
            setInspect(null)
            return
        }
        let cancelled = false
        setInspecting(true)
        runMaintenanceJob('inboundtemplate.inspect', { nodeUuid: primaryNodeUuid })
            .then((raw) => {
                if (cancelled) return
                const parsed = parseInboundTemplateInspect(raw)
                setInspect(parsed)
                setValues((prev) => {
                    const patch: Partial<IInboundTemplateFullFormValues> = {}
                    if (!prev.domain && parsed.nginxServerName) {
                        patch.domain = parsed.nginxServerName
                    }
                    const firstValid = parsed.certificates.find((c) => c.valid) ?? parsed.certificates[0]
                    if (needsCert && firstValid && !prev.certificateFile) {
                        patch.certificateFile = firstValid.certificateFile
                        patch.keyFile = firstValid.keyFile
                        if (!prev.domain && firstValid.domains[0] && !firstValid.domains[0].startsWith('*')) {
                            patch.domain = firstValid.domains[0]
                        }
                    }
                    return Object.keys(patch).length ? { ...prev, ...patch } : prev
                })
            })
            .catch(() => {
                if (!cancelled) setInspect(null)
            })
            .finally(() => {
                if (!cancelled) setInspecting(false)
            })
        return () => {
            cancelled = true
        }
    }, [primaryNodeUuid, needsCert, needsNginx])

    const profileNodes = useMemo(
        () => (catalog?.nodes ?? []).filter((n) => n.profileUuid === profileUuid),
        [catalog, profileUuid]
    )

    const formErrors = useMemo(() => validateInboundTemplateForm(values), [values])

    const handlePlan = async () => {
        if (formErrors.length > 0) return
        setBusyAction('plan')
        setError(null)
        setPlan(null)
        setConfirmed(false)
        setApplyResult(null)
        try {
            const res = (await runMaintenanceJob(
                'inboundtemplate.plan',
                buildInboundTemplatePlanPayload(values)
            )) as IInboundTemplatePlanResult
            setPlan(res)
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Ошибка preflight-проверки шаблона.')
        } finally {
            setBusyAction(null)
        }
    }

    const handleApply = async () => {
        if (!plan || !confirmed) return
        setBusyAction('apply')
        setError(null)
        try {
            const res = (await runMaintenanceJob(
                'inboundtemplate.apply',
                { planId: plan.planId },
                true
            )) as IInboundTemplateApplyResult
            setApplyResult(res)
            setPlan(null)
            setConfirmed(false)
            onMutated?.()
            await loadCatalog()
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Ошибка применения шаблона; выполнен откат.')
            await loadCatalog()
        } finally {
            setBusyAction(null)
        }
    }

    const handleRecover = async (operationId: string) => {
        setBusyAction(`recover-${operationId}`)
        setError(null)
        try {
            await runMaintenanceJob('inboundtemplate.recover', { operationId }, true)
            onMutated?.()
            await loadCatalog()
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Ошибка восстановления операции.')
        } finally {
            setBusyAction(null)
        }
    }

    const handleRemovePlan = async (operationId: string) => {
        setBusyAction(`rmplan-${operationId}`)
        setError(null)
        setRemovePlan(null)
        setRemoveConfirmed(false)
        try {
            const res = (await runMaintenanceJob('inboundtemplate.remove.plan', {
                operationId
            })) as IInboundTemplateRemovePlanResult
            setRemovePlan(res)
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Не удалось построить план удаления.')
        } finally {
            setBusyAction(null)
        }
    }

    const handleRemoveApply = async () => {
        if (!removePlan || !removeConfirmed) return
        setBusyAction('rmapply')
        setError(null)
        try {
            await runMaintenanceJob('inboundtemplate.remove.apply', { planId: removePlan.planId }, true)
            setRemovePlan(null)
            setRemoveConfirmed(false)
            onMutated?.()
            await loadCatalog()
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Ошибка удаления инбаунда.')
        } finally {
            setBusyAction(null)
        }
    }

    if (loadingCatalog) {
        return (
            <Group gap="xs" py="md">
                <Loader size="xs" />
                <Text c="dimmed" size="sm">
                    Загружаем ноды, сквады и состояние шаблонов...
                </Text>
            </Group>
        )
    }

    return (
        <Stack gap="md">
            <Alert color="teal" icon={<TbRocket size={18} />} variant="light">
                Полный цикл настройки ({templateId}) для профиля «{profileName}»: preflight-проверка,
                бэкап БД, добавление инбаунда, активация на ноде, файрвол/nginx при необходимости,
                сквады, хост и проверка реальным клиентом с автооткатом при ошибке.
            </Alert>

            {error && (
                <Alert color="red" icon={<TbAlertTriangle size={18} />} variant="light">
                    {error}
                </Alert>
            )}

            {(catalog?.pendingOperations.length ?? 0) > 0 && (
                <Alert color="orange" icon={<TbAlertTriangle size={18} />} title="Есть незавершённая операция">
                    <Stack gap="xs">
                        {catalog!.pendingOperations.map((op) => (
                            <Group justify="space-between" key={op.operationId}>
                                <Text size="sm">
                                    {op.remark || op.tag || op.operationId} ({op.templateId}, статус: {op.status})
                                </Text>
                                <Button
                                    color="orange"
                                    loading={busyAction === `recover-${op.operationId}`}
                                    onClick={() => void handleRecover(op.operationId)}
                                    size="xs"
                                    variant="light"
                                >
                                    Восстановить (recover)
                                </Button>
                            </Group>
                        ))}
                    </Stack>
                </Alert>
            )}

            {applyResult && (
                <Alert color="teal" icon={<TbCheck size={18} />} title="Инбаунд создан, проверен и добавлен в подписку">
                    <Stack gap={4}>
                        <Text size="sm">
                            Хост: <b>{applyResult.remark}</b> ({applyResult.hostAddress}:{applyResult.hostPort})
                        </Text>
                        <Text size="sm">
                            Инбаунд: <b>{applyResult.tag}</b> · Выходной IP проверен: <b>{applyResult.egressIp}</b>
                        </Text>
                    </Stack>
                </Alert>
            )}

            <Grid gap="sm">
                <Grid.Col span={{ base: 12, sm: 6 }}>
                    <MultiSelect
                        data={profileNodes.map((n) => ({
                            value: n.uuid,
                            label: `${n.name} (${n.address})${!n.sshEnrolled ? ' — нет SSH' : !n.isConnected ? ' — офлайн' : ''}`,
                            disabled: !n.isConnected || n.isDisabled || !n.sshEnrolled
                        }))}
                        label="Ноды профиля"
                        onChange={(v) => setValues((p) => ({ ...p, nodeUuids: v }))}
                        placeholder="Выберите ноду(ы)"
                        required
                        value={values.nodeUuids}
                    />
                </Grid.Col>
                <Grid.Col span={{ base: 12, sm: 6 }}>
                    <MultiSelect
                        data={(catalog?.squads ?? []).map((s) => ({ value: s.uuid, label: s.name }))}
                        label="Сквады подписки"
                        onChange={(v) => setValues((p) => ({ ...p, squadUuids: v }))}
                        placeholder="Выберите сквады"
                        required
                        value={values.squadUuids}
                    />
                </Grid.Col>

                <Grid.Col span={{ base: 6, sm: 4 }}>
                    <NumberInput
                        label={needsNginx ? 'Локальный порт Xray (127.0.0.1)' : 'Порт инбаунда'}
                        max={65535}
                        min={1}
                        onChange={(v) => setValues((p) => ({ ...p, port: Number(v) || meta.defaultPort }))}
                        required
                        value={values.port}
                    />
                </Grid.Col>
                <Grid.Col span={{ base: 6, sm: 4 }}>
                    <TextInput
                        label="Тег инбаунда (авто, если пусто)"
                        onChange={(e) => setValues((p) => ({ ...p, tag: e.currentTarget.value }))}
                        placeholder={meta.tagPrefix}
                        value={values.tag}
                    />
                </Grid.Col>
                <Grid.Col span={{ base: 12, sm: 4 }}>
                    <TextInput
                        label="Название хоста в подписке"
                        onChange={(e) => setValues((p) => ({ ...p, remark: e.currentTarget.value }))}
                        placeholder="Авто по имени ноды и тегу"
                        value={values.remark}
                    />
                </Grid.Col>

                {(needsCert || needsNginx) && (
                    <Grid.Col span={{ base: 12, sm: 6 }}>
                        <TextInput
                            description={
                                needsNginx
                                    ? inspect?.nginxServerName
                                        ? `Найден nginx server_name: ${inspect.nginxServerName}`
                                        : 'Домен HTTPS-сайта nginx на порту 443'
                                    : 'Домен, на который выписан TLS-сертификат'
                            }
                            label="Домен (FQDN)"
                            onChange={(e) => setValues((p) => ({ ...p, domain: e.currentTarget.value }))}
                            placeholder="node.example.com"
                            required={needsCert}
                            rightSection={inspecting ? <Loader size="xs" /> : undefined}
                            value={values.domain}
                        />
                    </Grid.Col>
                )}

                {needsCert && (
                    <>
                        {(inspect?.certificates.length ?? 0) > 0 && (
                            <Grid.Col span={{ base: 12, sm: 6 }}>
                                <Select
                                    clearable
                                    data={inspect!.certificates.map((c, idx) => ({
                                        value: String(idx),
                                        label: `${c.domains.join(', ') || c.certificateFile} (${c.valid ? 'валиден' : 'истёк'})`
                                    }))}
                                    label="Выбрать сертификат с ноды"
                                    onChange={(val) => {
                                        if (val === null) return
                                        const c = inspect!.certificates[Number(val)]
                                        if (!c) return
                                        setValues((p) => ({
                                            ...p,
                                            certificateFile: c.certificateFile,
                                            keyFile: c.keyFile,
                                            domain:
                                                p.domain ||
                                                (c.domains[0] && !c.domains[0].startsWith('*') ? c.domains[0] : p.domain)
                                        }))
                                    }}
                                    placeholder="Найденные сертификаты на ноде"
                                />
                            </Grid.Col>
                        )}
                        <Grid.Col span={{ base: 12, sm: 6 }}>
                            <TextInput
                                label="Путь к сертификату (fullchain.pem)"
                                onChange={(e) => setValues((p) => ({ ...p, certificateFile: e.currentTarget.value }))}
                                placeholder="/etc/letsencrypt/live/node.example.com/fullchain.pem"
                                required
                                value={values.certificateFile}
                            />
                        </Grid.Col>
                        <Grid.Col span={{ base: 12, sm: 6 }}>
                            <TextInput
                                label="Путь к приватному ключу (privkey.pem)"
                                onChange={(e) => setValues((p) => ({ ...p, keyFile: e.currentTarget.value }))}
                                placeholder="/etc/letsencrypt/live/node.example.com/privkey.pem"
                                required
                                value={values.keyFile}
                            />
                        </Grid.Col>
                    </>
                )}

                {needsReality && (
                    <>
                        <Grid.Col span={{ base: 12, sm: 6 }}>
                            <TextInput
                                label="Reality target (dest)"
                                onChange={(e) => setValues((p) => ({ ...p, realityTarget: e.currentTarget.value }))}
                                placeholder="www.google.com:443"
                                required
                                value={values.realityTarget}
                            />
                        </Grid.Col>
                        <Grid.Col span={{ base: 12, sm: 6 }}>
                            <TagsInput
                                label="Reality serverNames (SNI)"
                                onChange={(v) => setValues((p) => ({ ...p, serverNames: v }))}
                                placeholder="www.google.com"
                                required
                                value={values.serverNames}
                            />
                        </Grid.Col>
                        <Grid.Col span={{ base: 12, sm: 6 }}>
                            <TagsInput
                                description="Оставьте пустым для автогенерации"
                                label="Short IDs (hex)"
                                onChange={(v) => setValues((p) => ({ ...p, shortIds: v }))}
                                placeholder="a1b2c3d4"
                                value={values.shortIds}
                            />
                        </Grid.Col>
                        <Grid.Col span={{ base: 12, sm: 6 }}>
                            <TextInput
                                description="Оставьте пустым — ключ сгенерируется на ноде через xray x25519"
                                label="Приватный ключ Reality (опционально)"
                                onChange={(e) => setValues((p) => ({ ...p, realityPrivateKey: e.currentTarget.value }))}
                                value={values.realityPrivateKey}
                            />
                        </Grid.Col>
                    </>
                )}

                {meta.path && (
                    <>
                        <Grid.Col span={{ base: 12, sm: 6 }}>
                            <TextInput
                                label="Путь (path)"
                                onChange={(e) => setValues((p) => ({ ...p, path: e.currentTarget.value }))}
                                placeholder="/xrpc"
                                required
                                value={values.path}
                            />
                        </Grid.Col>
                        {(templateId === 'vless-xhttp' || templateId === 'vless-xhttp-reality') && (
                            <Grid.Col span={{ base: 12, sm: 6 }}>
                                <Select
                                    data={[...XHTTP_MODES]}
                                    label="Режим XHTTP"
                                    onChange={(v) => setValues((p) => ({ ...p, xhttpMode: v || 'auto' }))}
                                    value={values.xhttpMode}
                                />
                            </Grid.Col>
                        )}
                    </>
                )}

                {meta.grpcServiceName && (
                    <Grid.Col span={{ base: 12, sm: 6 }}>
                        <TextInput
                            label="Имя gRPC-сервиса"
                            onChange={(e) => setValues((p) => ({ ...p, grpcServiceName: e.currentTarget.value }))}
                            placeholder="grpc"
                            required
                            value={values.grpcServiceName}
                        />
                    </Grid.Col>
                )}

                {templateId === 'shadowsocks-2022' && (
                    <Grid.Col span={{ base: 12, sm: 6 }}>
                        <TextInput
                            description="Оставьте пустым для автогенерации 32-байтового base64-ключа"
                            label="Серверный ключ SS-2022 (опционально)"
                            onChange={(e) => setValues((p) => ({ ...p, ss2022Password: e.currentTarget.value }))}
                            value={values.ss2022Password}
                        />
                    </Grid.Col>
                )}

                {templateId === 'shadowsocks-classic' && (
                    <Grid.Col span={{ base: 12, sm: 6 }}>
                        <Select
                            data={[...SS_CLASSIC_METHODS]}
                            label="Метод шифрования Shadowsocks"
                            onChange={(v) =>
                                setValues((p) => ({
                                    ...p,
                                    ssClassicMethod: (v as TSsClassicMethod) || 'chacha20-ietf-poly1305'
                                }))
                            }
                            value={values.ssClassicMethod}
                        />
                    </Grid.Col>
                )}

                {!meta.ss2022 && !meta.ssClassic && (
                    <>
                        {templateId !== 'hysteria2' && (
                            <Grid.Col span={{ base: 6, sm: 4 }}>
                                <Select
                                    clearable
                                    data={FINGERPRINT_OPTIONS}
                                    label="Fingerprint"
                                    onChange={(v) => setValues((p) => ({ ...p, fingerprint: v || '' }))}
                                    value={values.fingerprint || null}
                                />
                            </Grid.Col>
                        )}
                        {!needsReality && (
                            <Grid.Col span={{ base: 6, sm: 4 }}>
                                <Select
                                    clearable
                                    data={ALPN_OPTIONS}
                                    label="ALPN"
                                    onChange={(v) => setValues((p) => ({ ...p, alpn: v || '' }))}
                                    value={values.alpn || null}
                                />
                            </Grid.Col>
                        )}
                    </>
                )}
            </Grid>

            {formErrors.length > 0 && (
                <Alert color="yellow" variant="light">
                    <Stack gap={2}>
                        {formErrors.map((e) => (
                            <Text key={e} size="xs">
                                • {e}
                            </Text>
                        ))}
                    </Stack>
                </Alert>
            )}

            <Group>
                <Button
                    disabled={formErrors.length > 0 || Boolean(busyAction)}
                    leftSection={<TbRefresh size={16} />}
                    loading={busyAction === 'plan'}
                    onClick={() => void handlePlan()}
                >
                    Проверить и построить план
                </Button>
            </Group>

            {plan && (
                <Paper p="md" radius="md" withBorder>
                    <Stack gap="sm">
                        <Group justify="space-between">
                            <Text fw={600} size="sm">
                                План применения: {plan.remark} ({plan.hostAddress}:{plan.hostPort})
                            </Text>
                            <Badge color="teal" variant="light">
                                {plan.tag}
                            </Badge>
                        </Group>
                        {plan.nodes.map((n) => (
                            <Group gap="xs" key={n.uuid} wrap="wrap">
                                <Badge color="gray" variant="light">
                                    {n.name} · IP {n.egressIp}
                                </Badge>
                                <Badge color="blue" variant="light">
                                    UFW: {n.ufwStatus}
                                    {n.ufwRulesNeeded.length > 0
                                        ? ` (откроем ${n.ufwRulesNeeded.map((r) => `${r.port}/${r.proto}`).join(', ')})`
                                        : ''}
                                </Badge>
                                {n.certValid && (
                                    <Badge color="teal" variant="light">
                                        TLS валиден{n.certNotAfter ? ` до ${n.certNotAfter}` : ''}
                                    </Badge>
                                )}
                                {n.realityReachable && (
                                    <Badge color="teal" variant="light">
                                        Reality dest доступен
                                    </Badge>
                                )}
                                {n.nginxAction !== 'none' && (
                                    <Badge color="violet" variant="light">
                                        nginx: {n.nginxAction} ({plan.locationPrefix})
                                    </Badge>
                                )}
                            </Group>
                        ))}
                        <Stack gap={2}>
                            {plan.actions.map((step, i) => (
                                <Text key={i} size="xs">
                                    {i + 1}. {step}
                                </Text>
                            ))}
                        </Stack>
                        <Checkbox
                            checked={confirmed}
                            label="Я проверил план и подтверждаю создание инбаунда, хоста и проверку клиентом"
                            onChange={(e) => setConfirmed(e.currentTarget.checked)}
                        />
                        <Group>
                            <Button
                                color="teal"
                                disabled={!confirmed || Boolean(busyAction)}
                                leftSection={<TbCheck size={16} />}
                                loading={busyAction === 'apply'}
                                onClick={() => void handleApply()}
                            >
                                Применить и проверить
                            </Button>
                        </Group>
                    </Stack>
                </Paper>
            )}

            {(catalog?.managedOperations.length ?? 0) > 0 && (
                <>
                    <Divider label="Созданные через мастер инбаунды" labelPosition="left" />
                    <Stack gap="xs">
                        {catalog!.managedOperations.map((op) => (
                            <Paper key={op.operationId} p="xs" radius="md" withBorder>
                                <Group justify="space-between" wrap="wrap">
                                    <Stack gap={2}>
                                        <Group gap="xs">
                                            <Text fw={600} size="sm">
                                                {op.remark}
                                            </Text>
                                            <Badge size="xs" variant="light">
                                                {op.templateId}
                                            </Badge>
                                            <Badge color="teal" size="xs" variant="light">
                                                {op.tag}
                                            </Badge>
                                        </Group>
                                        <Text c="dimmed" size="xs">
                                            {op.hostAddress}:{op.hostPort} · Ноды: {op.nodeNames.join(', ')}
                                            {op.egressIp ? ` · IP: ${op.egressIp}` : ''}
                                        </Text>
                                    </Stack>
                                    <Button
                                        color="red"
                                        leftSection={<TbTrash size={14} />}
                                        loading={busyAction === `rmplan-${op.operationId}`}
                                        onClick={() => void handleRemovePlan(op.operationId)}
                                        size="xs"
                                        variant="light"
                                    >
                                        Удалить
                                    </Button>
                                </Group>
                            </Paper>
                        ))}
                    </Stack>
                </>
            )}

            {removePlan && (
                <Paper p="md" radius="md" withBorder>
                    <Stack gap="sm">
                        <Text fw={600} size="sm">
                            План удаления: {removePlan.remark} ({removePlan.tag})
                        </Text>
                        <Stack gap={2}>
                            {removePlan.items.map((item, idx) => (
                                <Text key={idx} size="xs">
                                    • {item}
                                </Text>
                            ))}
                        </Stack>
                        <Checkbox
                            checked={removeConfirmed}
                            label="Подтверждаю удаление всех созданных этим мастером объектов (с бэкапом БД)"
                            onChange={(e) => setRemoveConfirmed(e.currentTarget.checked)}
                        />
                        <Group>
                            <Button
                                color="red"
                                disabled={!removeConfirmed || Boolean(busyAction)}
                                loading={busyAction === 'rmapply'}
                                onClick={() => void handleRemoveApply()}
                                size="xs"
                            >
                                Удалить всё созданное
                            </Button>
                            <Button
                                onClick={() => {
                                    setRemovePlan(null)
                                    setRemoveConfirmed(false)
                                }}
                                size="xs"
                                variant="subtle"
                            >
                                Отмена
                            </Button>
                        </Group>
                    </Stack>
                </Paper>
            )}
        </Stack>
    )
}
