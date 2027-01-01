import {
    Alert,
    Badge,
    Button,
    Checkbox,
    Code,
    Divider,
    Grid,
    Group,
    Loader,
    MultiSelect,
    NumberInput,
    Paper,
    Select,
    Stack,
    Text,
    TextInput
} from '@mantine/core'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { TbAlertTriangle, TbCheck, TbCloud, TbRefresh, TbTrash } from 'react-icons/tb'

import { executeMaintenance } from '@pages/dashboard/maintenance/maintenance.api'
import { resolveQueuedResult, type Action, type Data } from '@pages/dashboard/maintenance/maintenance.model'

import {
    buildCdn4gPlanPayload,
    CDN4G_DEFAULT_PATH,
    CDN4G_DEFAULT_PORT,
    type ICdn4gApplyResult,
    type ICdn4gCatalog,
    type ICdn4gFormValues,
    type ICdn4gPlanResult,
    type ICdn4gRemovePlanResult,
    parseCdn4gCatalog,
    validateCdn4gForm
} from './cdn4g-template.model'

interface IProps {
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

export function Cdn4gTemplatePanel({ profileUuid, profileName, onMutated }: IProps) {
    const [catalog, setCatalog] = useState<ICdn4gCatalog | null>(null)
    const [loadingCatalog, setLoadingCatalog] = useState(true)
    const [error, setError] = useState<string | null>(null)

    const [values, setValues] = useState<ICdn4gFormValues>({
        nodeUuid: '',
        profileUuid,
        countryLabel: profileName,
        cdnDomain: '',
        originPort: CDN4G_DEFAULT_PORT,
        path: CDN4G_DEFAULT_PATH,
        tag: '',
        remark: '',
        squadUuids: [],
        nginxTarget: ''
    })

    const [plan, setPlan] = useState<ICdn4gPlanResult | null>(null)
    const [confirmed, setConfirmed] = useState(false)
    const [busyAction, setBusyAction] = useState<string | null>(null)
    const [applyResult, setApplyResult] = useState<ICdn4gApplyResult | null>(null)

    const [removePlan, setRemovePlan] = useState<ICdn4gRemovePlanResult | null>(null)
    const [removeConfirmed, setRemoveConfirmed] = useState(false)

    const loadCatalog = useCallback(async () => {
        setLoadingCatalog(true)
        setError(null)
        try {
            const raw = await runMaintenanceJob('cdn4g.catalog')
            const parsed = parseCdn4gCatalog(raw)
            setCatalog(parsed)
            const matchingNode = parsed.nodes.find((n) => n.profileUuid === profileUuid && n.isConnected && !n.isDisabled)
            setValues((prev) => ({
                ...prev,
                profileUuid,
                nodeUuid: prev.nodeUuid || matchingNode?.uuid || '',
                squadUuids: prev.squadUuids.length ? prev.squadUuids : parsed.squads.map((s) => s.uuid)
            }))
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Не удалось загрузить каталог CDN xHTTP.')
        } finally {
            setLoadingCatalog(false)
        }
    }, [profileUuid])

    useEffect(() => {
        void loadCatalog()
    }, [loadCatalog])

    const profileNodes = useMemo(
        () => (catalog?.nodes ?? []).filter((n) => n.profileUuid === profileUuid),
        [catalog, profileUuid]
    )

    const formErrors = useMemo(() => validateCdn4gForm(values), [values])

    const handlePlan = async () => {
        if (formErrors.length > 0) return
        setBusyAction('plan')
        setError(null)
        setPlan(null)
        setConfirmed(false)
        setApplyResult(null)
        try {
            const res = (await runMaintenanceJob('cdn4g.plan', buildCdn4gPlanPayload(values))) as ICdn4gPlanResult
            setPlan(res)
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Ошибка preflight-проверки CDN xHTTP.')
        } finally {
            setBusyAction(null)
        }
    }

    const handleApply = async () => {
        if (!plan || !confirmed) return
        setBusyAction('apply')
        setError(null)
        try {
            const res = (await runMaintenanceJob('cdn4g.apply', { planId: plan.planId }, true)) as ICdn4gApplyResult
            setApplyResult(res)
            setPlan(null)
            setConfirmed(false)
            onMutated?.()
            await loadCatalog()
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Ошибка применения CDN xHTTP (изменения откачены).')
            await loadCatalog()
        } finally {
            setBusyAction(null)
        }
    }

    const handleRecover = async (operationId: string) => {
        setBusyAction('recover')
        setError(null)
        try {
            await runMaintenanceJob('cdn4g.recover', { operationId }, true)
            onMutated?.()
            await loadCatalog()
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Ошибка восстановления (recover).')
        } finally {
            setBusyAction(null)
        }
    }

    const handleRemovePlan = async (operationId: string) => {
        setBusyAction('remove-plan')
        setError(null)
        setRemoveConfirmed(false)
        try {
            const res = (await runMaintenanceJob('cdn4g.remove.plan', { operationId })) as ICdn4gRemovePlanResult
            setRemovePlan(res)
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Не удалось составить план удаления CDN xHTTP.')
        } finally {
            setBusyAction(null)
        }
    }

    const handleRemoveApply = async () => {
        if (!removePlan || !removeConfirmed) return
        setBusyAction('remove-apply')
        setError(null)
        try {
            await runMaintenanceJob('cdn4g.remove.apply', { planId: removePlan.planId }, true)
            setRemovePlan(null)
            setRemoveConfirmed(false)
            onMutated?.()
            await loadCatalog()
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Не удалось удалить CDN xHTTP.')
        } finally {
            setBusyAction(null)
        }
    }

    if (loadingCatalog && !catalog) {
        return (
            <Group gap="xs" py="md">
                <Loader size="xs" />
                <Text c="dimmed" size="sm">
                    Загружаем список нод, сквадов и состояние CDN xHTTP...
                </Text>
            </Group>
        )
    }

    const profileManaged = (catalog?.managedOperations ?? []).filter((o) => o.profileUuid === profileUuid)

    return (
        <Stack gap="md">
            <Alert color="blue" icon={<TbCloud size={18} />} variant="light">
                <Text size="sm">
                    {catalog?.notice ||
                        'Ресурс CDN создаётся вручную у вашего CDN-провайдера. Мастер настроит origin на ноде, инбаунд в профиле, хост и добавит его в выбранные сквады подписки.'}
                </Text>
            </Alert>

            {error && (
                <Alert color="red" icon={<TbAlertTriangle size={18} />} title="Ошибка" variant="light">
                    <Text size="sm">{error}</Text>
                </Alert>
            )}

            {(catalog?.pendingOperations.length ?? 0) > 0 && (
                <Alert color="orange" icon={<TbAlertTriangle size={18} />} title="Есть незавершённая операция CDN xHTTP">
                    <Stack gap="xs">
                        {catalog!.pendingOperations.map((op) => (
                            <Group justify="space-between" key={op.operationId}>
                                <Text size="sm">
                                    {op.remark || op.cdnDomain} ({op.nodeName}) — статус: <Code>{op.status}</Code>
                                </Text>
                                <Button
                                    color="orange"
                                    loading={busyAction === 'recover'}
                                    onClick={() => void handleRecover(op.operationId)}
                                    size="xs"
                                >
                                    Откатить (recover)
                                </Button>
                            </Group>
                        ))}
                    </Stack>
                </Alert>
            )}

            {applyResult && (
                <Alert
                    color={applyResult.verificationStatus === 'verified' ? 'teal' : 'yellow'}
                    icon={applyResult.verificationStatus === 'verified' ? <TbCheck size={18} /> : <TbAlertTriangle size={18} />}
                    title={
                        applyResult.verificationStatus === 'verified'
                            ? 'CDN xHTTP создан и полностью проверен'
                            : 'Origin на ноде работает, но CDN не подтверждён'
                    }
                    variant="light"
                >
                    <Stack gap={4}>
                        <Text size="sm">
                            Хост <Code>{applyResult.remark}</Code> ({applyResult.cdnDomain}) добавлен в подписку, инбаунд{' '}
                            <Code>{applyResult.tag}</Code> на порту <Code>{applyResult.originPort}</Code>.
                        </Text>
                        {applyResult.originEgressIp && (
                            <Text size="xs">Локальная проверка origin: OK (выход {applyResult.originEgressIp}).</Text>
                        )}
                        {applyResult.cdnProbeOk && applyResult.cdnEgressIp && (
                            <Text size="xs">Сквозная проверка через CDN: OK (выход {applyResult.cdnEgressIp}).</Text>
                        )}
                        {applyResult.verificationWarning && (
                            <Text c="orange" size="xs">
                                {applyResult.verificationWarning}
                            </Text>
                        )}
                    </Stack>
                </Alert>
            )}

            <Grid gap="sm">
                <Grid.Col span={{ base: 12, sm: 6 }}>
                    <Select
                        data={profileNodes.map((n) => ({
                            value: n.uuid,
                            label: n.name + ' (' + n.address + ')' + (n.sshEnrolled ? '' : ' — нет SSH в rr')
                        }))}
                        description={'Активный профиль: ' + profileName}
                        label="Нода"
                        onChange={(val) => setValues((p) => ({ ...p, nodeUuid: val || '' }))}
                        placeholder="Выберите ноду этого профиля"
                        required
                        value={values.nodeUuid || null}
                    />
                </Grid.Col>
                <Grid.Col span={{ base: 12, sm: 6 }}>
                    <TextInput
                        description="Используется для имени хоста и тега"
                        label="Страна / локация"
                        onChange={(e) => setValues((p) => ({ ...p, countryLabel: e.currentTarget.value }))}
                        placeholder="🇫🇮 Финляндия"
                        required
                        value={values.countryLabel}
                    />
                </Grid.Col>
                <Grid.Col span={{ base: 12, sm: 8 }}>
                    <TextInput
                        description="Домен CDN-ресурса у вашего CDN-провайдера"
                        label="CDN-домен"
                        onChange={(e) => setValues((p) => ({ ...p, cdnDomain: e.currentTarget.value }))}
                        placeholder="cdn.example.com"
                        required
                        value={values.cdnDomain}
                    />
                </Grid.Col>
                <Grid.Col span={{ base: 12, sm: 4 }}>
                    <NumberInput
                        allowDecimal={false}
                        label="Порт origin (127.0.0.1)"
                        max={65535}
                        min={1024}
                        onChange={(val) => setValues((p) => ({ ...p, originPort: val }))}
                        required
                        value={values.originPort}
                    />
                </Grid.Col>
                <Grid.Col span={{ base: 12, sm: 6 }}>
                    <TextInput
                        label="Путь XHTTP"
                        onChange={(e) => setValues((p) => ({ ...p, path: e.currentTarget.value }))}
                        placeholder={CDN4G_DEFAULT_PATH}
                        required
                        value={values.path}
                    />
                </Grid.Col>
                <Grid.Col span={{ base: 12, sm: 6 }}>
                    <MultiSelect
                        data={(catalog?.squads ?? []).map((s) => ({ value: s.uuid, label: s.name }))}
                        label="Сквады подписки"
                        onChange={(val) => setValues((p) => ({ ...p, squadUuids: val }))}
                        placeholder="Выберите сквады"
                        required
                        value={values.squadUuids}
                    />
                </Grid.Col>
                <Grid.Col span={{ base: 12, sm: 6 }}>
                    <TextInput
                        description="Оставьте пустым для автогенерации"
                        label="Тег инбаунда (опционально)"
                        onChange={(e) => setValues((p) => ({ ...p, tag: e.currentTarget.value }))}
                        placeholder="Finland-CDN-XHTTP"
                        value={values.tag}
                    />
                </Grid.Col>
                <Grid.Col span={{ base: 12, sm: 6 }}>
                    <TextInput
                        description="Оставьте пустым: «<Страна> 4G»"
                        label="Название хоста в подписке (опционально)"
                        onChange={(e) => setValues((p) => ({ ...p, remark: e.currentTarget.value }))}
                        placeholder="🇫🇮 Финляндия 4G"
                        value={values.remark}
                    />
                </Grid.Col>
            </Grid>

            {formErrors.length > 0 && (
                <Alert color="yellow" variant="light">
                    <Stack gap={2}>
                        {formErrors.map((msg) => (
                            <Text key={msg} size="xs">
                                • {msg}
                            </Text>
                        ))}
                    </Stack>
                </Alert>
            )}

            <Group justify="space-between">
                <Button
                    leftSection={<TbRefresh size={16} />}
                    loading={loadingCatalog}
                    onClick={() => void loadCatalog()}
                    variant="subtle"
                >
                    Обновить состояние
                </Button>
                <Button
                    disabled={formErrors.length > 0 || busyAction !== null || (catalog?.pendingOperations.length ?? 0) > 0}
                    loading={busyAction === 'plan'}
                    onClick={() => void handlePlan()}
                >
                    Проверить и составить план
                </Button>
            </Group>

            {plan && (
                <Paper p="sm" radius="md" withBorder>
                    <Stack gap="xs">
                        <Text fw={600} size="sm">
                            Предпросмотр плана CDN xHTTP
                        </Text>
                        {plan.summary?.nginxFile && (
                            <Text size="xs">
                                Файл nginx: <Code>{plan.summary.nginxFile}</Code>
                                {plan.summary.nginxServerName ? ' · server_name ' + plan.summary.nginxServerName : ''}
                                {plan.summary.nginxReason ? ' · ' + plan.summary.nginxReason : ''}
                            </Text>
                        )}
                        {(plan.summary?.nginxCandidates?.length || plan.summary?.nginxAction === 'create_server') && (
                            <Select
                                label="Сайт nginx для origin CDN"
                                description="Если подходящий origin не определён однозначно, мастер создаёт отдельный server-блок. Можно выбрать другой кандидат и составить план заново."
                                data={[
                                    { value: 'dedicated', label: 'Отдельный server-блок origin CDN' },
                                    ...(plan.summary.nginxCandidates ?? []).map((c) => ({
                                        value: c.id,
                                        label: c.file + ' · ' + ((c.serverNames || []).join(', ') || 'без server_name') + (c.runtime === 'docker' ? ' · remnawave-nginx' : '')
                                    }))
                                ]}
                                value={values.nginxTarget || plan.summary.nginxChoice || 'dedicated'}
                                onChange={(val) => {
                                    setValues((prev) => ({ ...prev, nginxTarget: val || '' }))
                                    setPlan(null)
                                    setConfirmed(false)
                                }}
                            />
                        )}
                        {plan.checks.map((chk) => (
                            <Text key={chk} size="xs">
                                ✓ {chk}
                            </Text>
                        ))}
                        <Divider my={4} />
                        <Checkbox
                            checked={confirmed}
                            label="Подтверждаю создание бэкапа БД, настройку nginx origin на ноде, добавление инбаунда, хоста и привязку к сквадам."
                            onChange={(e) => setConfirmed(e.currentTarget.checked)}
                        />
                        <Group justify="flex-end">
                            <Button onClick={() => setPlan(null)} size="xs" variant="default">
                                Отмена
                            </Button>
                            <Button
                                color="teal"
                                disabled={!confirmed || busyAction !== null}
                                loading={busyAction === 'apply'}
                                onClick={() => void handleApply()}
                                size="xs"
                            >
                                Применить и проверить
                            </Button>
                        </Group>
                    </Stack>
                </Paper>
            )}

            {profileManaged.length > 0 && (
                <>
                    <Divider label="Настроенные CDN xHTTP в этом профиле" labelPosition="left" />
                    <Stack gap="xs">
                        {profileManaged.map((op) => (
                            <Paper key={op.operationId} p="xs" radius="md" withBorder>
                                <Group justify="space-between" wrap="nowrap">
                                    <Stack gap={2}>
                                        <Group gap="xs">
                                            <Text fw={600} size="sm">
                                                {op.remark}
                                            </Text>
                                            <Badge
                                                color={op.verificationStatus === 'verified' ? 'teal' : 'yellow'}
                                                size="xs"
                                                variant="light"
                                            >
                                                {op.verificationStatus === 'verified'
                                                    ? 'Проверен (origin + CDN)'
                                                    : 'Origin OK, CDN не подтверждён'}
                                            </Badge>
                                        </Group>
                                        <Text c="dimmed" size="xs">
                                            {op.cdnDomain} → {op.tag} (:{op.originPort}, {op.path})
                                        </Text>
                                    </Stack>
                                    <Button
                                        color="red"
                                        leftSection={<TbTrash size={14} />}
                                        loading={busyAction === 'remove-plan'}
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
                <Paper p="sm" radius="md" withBorder>
                    <Stack gap="xs">
                        <Text c="red" fw={600} size="sm">
                            Подтверждение удаления CDN xHTTP «{removePlan.remark}»
                        </Text>
                        {removePlan.items.map((item) => (
                            <Text key={item} size="xs">
                                • {item}
                            </Text>
                        ))}
                        <Checkbox
                            checked={removeConfirmed}
                            label="Подтверждаю удаление хоста, инбаунда, связей со сквадами и nginx-блока (с бэкапом)."
                            onChange={(e) => setRemoveConfirmed(e.currentTarget.checked)}
                        />
                        <Group justify="flex-end">
                            <Button onClick={() => setRemovePlan(null)} size="xs" variant="default">
                                Отмена
                            </Button>
                            <Button
                                color="red"
                                disabled={!removeConfirmed || busyAction !== null}
                                loading={busyAction === 'remove-apply'}
                                onClick={() => void handleRemoveApply()}
                                size="xs"
                            >
                                Удалить всё
                            </Button>
                        </Group>
                    </Stack>
                </Paper>
            )}
        </Stack>
    )
}