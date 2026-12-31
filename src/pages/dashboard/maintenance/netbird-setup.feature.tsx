import { Alert, Badge, Button, Card, Checkbox, Group, Modal, MultiSelect, PasswordInput, Stack, Switch, Text, TextInput } from '@mantine/core'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbNetwork, TbPlugConnectedX, TbRefresh } from 'react-icons/tb'
import { executeMaintenance } from './maintenance.api'
import { asRecord, asRows, isJobId, parseJob, safeLabel, type Action, type Data } from './maintenance.model'
import { NETBIRD_CLOUD, netbirdApplyPayload, netbirdDisconnectPayload, netbirdPlanId, netbirdPlanPayload, netbirdTokenSetPayload } from './netbird-setup.model'

const wait = (signal: AbortSignal) => new Promise<void>((resolve, reject) => {
    const stop = () => { clearTimeout(timer); signal.removeEventListener('abort', stop); reject(new Error('aborted')) }
    const timer = setTimeout(() => { signal.removeEventListener('abort', stop); resolve() }, 1200)
    if (signal.aborted) { stop(); return }
    signal.addEventListener('abort', stop, { once: true })
})

export function NetbirdSetupFeature({ supported, disabled }: { supported: Set<Action>; disabled: boolean }) {
    const { i18n } = useTranslation(), ru = (i18n.resolvedLanguage || i18n.language || '').startsWith('ru')
    const l = (r: string, e: string) => ru ? r : e
    const query = useQueryClient()
    const [opened, setOpened] = useState(false), [busy, setBusy] = useState(false), [catalog, setCatalog] = useState<Data>({}), [plan, setPlan] = useState<Data>({})
    const [panel, setPanel] = useState(true), [nodes, setNodes] = useState<string[]>([]), [join, setJoin] = useState(false), [origin, setOrigin] = useState(NETBIRD_CLOUD)
    const [keys, setKeys] = useState<Record<string, string>>({}), [confirmed, setConfirmed] = useState(false), [error, setError] = useState(''), [uncertain, setUncertain] = useState(false)
    const [jobId, setJobId] = useState<string | null>(null)
    const [disconnectOpen, setDisconnectOpen] = useState(false), [disconnectPurge, setDisconnectPurge] = useState(false), [disconnectConfirmed, setDisconnectConfirmed] = useState(false), [disconnectResult, setDisconnectResult] = useState<Data>({})
    const [apiToken, setApiToken] = useState('')
    const lock = useRef(false), controller = useRef<AbortController | null>(null), alive = useRef(true)
    useEffect(() => { alive.current = true; return () => { alive.current = false; controller.current?.abort() } }, [])
    const clearSecrets = () => { setKeys({}); setApiToken(''); setConfirmed(false) }

    async function readExisting(id: string, signal: AbortSignal): Promise<unknown> {
        for (let i = 0; i < 600; i++) {
            signal.throwIfAborted()
            const state = parseJob(await executeMaintenance('job.status', { id }, false, signal))
            if (!state || state.state === 'failed') throw new Error('job_failed')
            if (state.state === 'succeeded') return state.result
            await wait(signal)
        }
        throw new Error('job_pending')
    }

    async function request(action: Action, payload: Data = {}, confirm = false, signal: AbortSignal) {
        let initial: Data
        try { initial = asRecord(await executeMaintenance(action, payload, confirm, signal)) }
        finally { if (action === 'netbird.setup.apply') delete payload.setupKeys; if (action === 'netbird.setup.token.set') delete payload.token }
        if (!isJobId(initial.jobId)) return initial
        if (action === 'netbird.setup.apply' && alive.current) setJobId(initial.jobId)
        return asRecord(await readExisting(initial.jobId, signal))
    }

    async function guarded(fn: (signal: AbortSignal) => Promise<void>, mutation = false) {
        if (lock.current) return
        lock.current = true; setBusy(true); setError(''); controller.current = new AbortController(); const signal = controller.current.signal
        try { await fn(signal) } catch { if (!signal.aborted && alive.current) { setError(l('Не удалось подтвердить результат. Проверьте состояние на сервере.', 'Operation was not confirmed. Check server status.')); if (mutation) setUncertain(true) } }
        finally { lock.current = false; if (alive.current) setBusy(false) }
    }

    function open() {
        setOpened(true); setPlan({}); setDisconnectResult({}); setUncertain(false); setJobId(null); clearSecrets(); setNodes([]); setJoin(false); setOrigin(NETBIRD_CLOUD)
        void guarded(async signal => {
            const c = await request('netbird.setup.catalog', {}, false, signal)
            setCatalog(c)
            setPanel(asRecord(c.panel).installed !== true)
            setOrigin(NETBIRD_CLOUD)
        })
    }

    function resetPlan() { setPlan({}); setJobId(null); setUncertain(false); clearSecrets() }
    function refresh() { void guarded(async signal => { setCatalog(await request('netbird.setup.catalog', {}, false, signal)); void query.invalidateQueries({ queryKey: ['maintenance', 'status', 'netbird.status'] }) }) }
    function preview() { const p = netbirdPlanPayload(panel, nodes, join, origin, catalog); if (!p) return; clearSecrets(); setPlan({}); setJobId(null); setUncertain(false); void guarded(async signal => { setPlan(await request('netbird.setup.plan', p, false, signal)) }) }
    function saveToken(value: string) { const payload = netbirdTokenSetPayload(supported, value); if (!payload) return; setApiToken(''); void guarded(async signal => { await request('netbird.setup.token.set', payload, true, signal); setCatalog(await request('netbird.setup.catalog', {}, false, signal)) }, true) }
    function apply() { const payload = netbirdApplyPayload(supported, plan, keys, Date.now() / 1000, catalog.tokenConfigured === true); if (!payload || !confirmed) return; clearSecrets(); setUncertain(true); void guarded(async signal => { const res = await request('netbird.setup.apply', payload, true, signal); setPlan(res); setUncertain(false); setJobId(null); const c = await request('netbird.setup.catalog', {}, false, signal); setCatalog(c); void query.invalidateQueries({ queryKey: ['maintenance', 'status', 'netbird.status'] }) }, true) }
    function inspect(id: unknown) { if (!netbirdPlanId(id)) return; void guarded(async signal => { const res = await request('netbird.setup.status', { planId: id }, false, signal); setPlan(res); setUncertain(res.state === 'applying'); void query.invalidateQueries({ queryKey: ['maintenance', 'status', 'netbird.status'] }) }) }
    function poll() { if (!jobId) return; void guarded(async signal => { setPlan(asRecord(await readExisting(jobId, signal))); setUncertain(false); setJobId(null); void query.invalidateQueries({ queryKey: ['maintenance', 'status', 'netbird.status'] }) }, true) }
    function recover(id: unknown) { if (!netbirdPlanId(id) || !supported.has('netbird.setup.recover')) return; void guarded(async signal => { setPlan(await request('netbird.setup.recover', { planId: id }, true, signal)); setUncertain(false); setJobId(null); void query.invalidateQueries({ queryKey: ['maintenance', 'status', 'netbird.status'] }) }, true) }
    function runDisconnect() {
        const payload = netbirdDisconnectPayload(supported, 'panel', disconnectPurge)
        if (!payload || !disconnectConfirmed) return
        setDisconnectOpen(false); setDisconnectConfirmed(false)
        void guarded(async signal => {
            const res = await request('netbird.setup.disconnect', payload, true, signal)
            setDisconnectResult(res)
            setPlan({})
            const c = await request('netbird.setup.catalog', {}, false, signal)
            setCatalog(c)
            void query.invalidateQueries({ queryKey: ['maintenance', 'status', 'netbird.status'] })
        }, true)
    }
    function close() { if (busy) return; clearSecrets(); setDisconnectOpen(false); setDisconnectConfirmed(false); setOpened(false); setPlan({}); setDisconnectResult({}); setUncertain(false); setJobId(null) }

    if (!supported.has('netbird.setup.catalog') || !supported.has('netbird.setup.plan') || !supported.has('job.status')) return null
    const panelState = asRecord(catalog.panel)
    const canJoinCloud = catalog.cloudJoinEnabled === true || catalog.joinEnabled === true
    const canFixedOrigin = catalog.fixedOriginJoinEnabled === true
    const canDisconnect = supported.has('netbird.setup.disconnect') && panelState.installed === true && panelState.owned === true
    const candidates = asRows(catalog.nodes).filter(v => v.sshEnrolled === true && typeof v.uuid === 'string').map(v => ({ value: String(v.uuid), label: safeLabel(v.name) || String(v.uuid) }))
    const pending = Array.isArray(catalog.pendingOperations) ? catalog.pendingOperations.filter(netbirdPlanId) : []
    const recent = asRows(catalog.recentOperations).filter(v => netbirdPlanId(v.planId) && !pending.includes(String(v.planId)))
    const rows = asRows(plan.targets), result = asRows(plan.results), planReady = plan.state === 'planned' && !uncertain
    const tokenConfigured = catalog.tokenConfigured === true
    const canApply = netbirdApplyPayload(supported, plan, keys, Date.now() / 1000, tokenConfigured) !== null && confirmed && !uncertain
    const label = (state: unknown) => ({
        installed: l('Установлен', 'Installed'),
        connected: l('Подключён', 'Connected'),
        disconnected: l('Отключён', 'Disconnected'),
        purged: l('Отключён и удалён', 'Disconnected and purged'),
        connected_overlay_blocked: l('Подключён, порт управления через NetBird недоступен', 'Connected; overlay management port unreachable'),
        failed_disconnected: l('Ошибка, новое подключение отключено', 'Failed; new connection disconnected'),
        recovery_required: l('Требуется проверка восстановления', 'Recovery check required'),
        recovered_observed: l('Состояние проверено', 'State inspected'),
        failed: l('Не подтверждено', 'Not confirmed'),
        joining: l('Регистрация', 'Registering'),
        started: l('Выполняется', 'Running'),
    } as Record<string, string>)[String(state)] || '—'

    return <><Button leftSection={<TbNetwork />} disabled={disabled} onClick={open}>{l('Установить / настроить NetBird', 'Install / set up NetBird')}</Button>
        <Modal opened={opened} onClose={close} title={l('Мастер NetBird', 'NetBird wizard')} centered size="lg" closeOnEscape={!busy} closeOnClickOutside={!busy} withCloseButton={!busy}>
            <Stack gap="md">
                <Alert color="blue">{l('Устанавливает клиент панели и выбранных нод с проверенным SSH. Не переносит адреса управления, DNS и рабочие маршруты. Для подключения к NetBird Cloud нужен одноразовый setup-key. Проверка TCP не подтверждает авторизацию RPC.', 'Installs the panel and chosen nodes using enrolled, verified SSH. Does not migrate management addresses, DNS or existing routes. Joining NetBird Cloud requires a one-time setup key. TCP checks are not authenticated RPC checks.')}</Alert>
                {error && <Alert color="orange">{error}</Alert>}
                {catalog.applyEnabled === false && <Alert color="orange">{l('Установка ещё не прошла проверку на реальном хосте. Можно подготовить план, но применение заблокировано.', 'Installation has not yet been qualified on a real host. Preview is available; apply is blocked.')}</Alert>}
                {catalog.remoteInstallEnabled === false && <Alert color="yellow">{l('Установка через SSH на удалённых нодах ещё проверяется. Сейчас можно установить клиент только на сервере панели.', 'Remote SSH installation is still being qualified. Currently installation is available only on the panel host.')}</Alert>}
                {!canJoinCloud && catalog.joinEnabled === false && <Alert color="yellow">{l('Автоматическое подключение ещё закрыто флагом релиза. Установка клиента выполняется отдельно, после неё подключение доступно через rr.', 'Automatic joining is currently gated off for release. Install the client separately, or use rr to join.')}</Alert>}
                {supported.has('netbird.setup.token.set') && <Card withBorder padding="sm">
                    <Group justify="space-between" mb={4}>
                        <Text fw={600} size="sm">{l('API-токен NetBird Cloud (автоматические ключи)', 'NetBird Cloud API token (automatic keys)')}</Text>
                        <Badge color={tokenConfigured ? 'green' : 'gray'}>{tokenConfigured ? l('Сохранён', 'Saved') : l('Не задан', 'Not set')}</Badge>
                    </Group>
                    <Text size="xs" c="dimmed" mb="xs">{l('Сохраняется один раз на сервере панели (0600). Позволяет подключать панель и ноды в один клик с автоматическим созданием и отзывом одноразовых ключей.', 'Stored once on the panel host (0600). Enables one-click joins with automatic one-off key creation and revocation.')}</Text>
                    <Group align="flex-end" gap="xs">
                        <PasswordInput style={{ flex: 1 }} size="xs" placeholder={l('Вставьте NetBird API-токен (nbp_...)', 'Paste NetBird API token (nbp_...)')} autoComplete="new-password" value={apiToken} disabled={busy || uncertain} onChange={e => setApiToken(e.currentTarget.value)} />
                        <Button size="xs" disabled={busy || uncertain || !apiToken || !netbirdTokenSetPayload(supported, apiToken)} onClick={() => saveToken(apiToken)}>{l('Сохранить', 'Save')}</Button>
                        {tokenConfigured && <Button size="xs" variant="light" color="red" disabled={busy || uncertain} onClick={() => saveToken('')}>{l('Удалить', 'Clear')}</Button>}
                    </Group>
                </Card>}
                {Object.keys(panelState).length > 0 && <Card withBorder padding="sm">
                    <Group justify="space-between" mb={4}>
                        <Text fw={600} size="sm">{l('Текущее состояние панели', 'Current panel status')}</Text>
                        <Badge color={panelState.managementConnected === true ? 'green' : panelState.installed === true ? 'blue' : 'gray'}>
                            {panelState.managementConnected === true ? l('Подключён', 'Connected') : panelState.installed === true ? l('Установлен', 'Installed') : l('Не установлен', 'Not installed')}
                        </Badge>
                    </Group>
                    {safeLabel(panelState.overlayAddress) && <Text size="xs">NetBird IP: <strong>{safeLabel(panelState.overlayAddress)}</strong></Text>}
                    {safeLabel(panelState.managementUrl) && <Text size="xs" c="dimmed">{l('Управление', 'Management')}: {safeLabel(panelState.managementUrl)}</Text>}
                    {canDisconnect && <Group mt="xs"><Button size="xs" variant="light" color="red" leftSection={<TbPlugConnectedX size={14} />} disabled={busy || uncertain} onClick={() => { setDisconnectPurge(false); setDisconnectConfirmed(false); setDisconnectOpen(true) }}>{l('Отключить / откатить NetBird', 'Disconnect / rollback NetBird')}</Button></Group>}
                </Card>}
                {!!disconnectResult.state && <Alert color={disconnectResult.status === 'ok' ? 'green' : 'orange'}>{l('Откат NetBird', 'NetBird rollback')}: {label(disconnectResult.state)} ({disconnectResult.routeDnsPreserved === true ? l('маршруты и DNS сохранены', 'routes and DNS preserved') : l('требуется проверка маршрутов', 'check routes')})</Alert>}
                {!!pending.length && <Alert color="orange"><Stack gap="xs"><Text size="sm">{l('Есть незавершённая операция; сначала проверьте её.', 'An unfinished operation must be checked first.')}</Text>{pending.map(id => <Group key={id}><Button size="xs" disabled={busy} onClick={() => inspect(id)}>{l('Статус', 'Status')} {id.slice(0, 8)}</Button>{supported.has('netbird.setup.recover') && <Button size="xs" variant="light" color="orange" disabled={busy} onClick={() => recover(id)}>{l('Проверить после прерывания', 'Inspect after interruption')}</Button>}</Group>)}</Stack></Alert>}
                {!!recent.length && <Group gap="xs"><Text size="xs" c="dimmed">{l('Последние операции (сохранённый результат)', 'Recent operations (recorded result)')}</Text>{recent.map(op => <Button key={String(op.planId)} size="compact-xs" variant="subtle" disabled={busy} onClick={() => inspect(op.planId)}>{String(op.planId).slice(0, 8)}</Button>)}</Group>}
                <Switch label={l('Сервер панели', 'Panel server')} checked={panel} disabled={busy || uncertain} onChange={e => { setPanel(e.currentTarget.checked); resetPlan() }} />
                <MultiSelect label={l('Ноды (до 3 за операцию)', 'Nodes (up to 3 per operation)')} data={candidates} value={nodes} onChange={value => { if (value.length <= 3) { setNodes(value); resetPlan() } }} maxValues={3} disabled={busy || uncertain || catalog.remoteInstallEnabled !== true} searchable nothingFoundMessage={l('Нет нод с проверенным SSH', 'No nodes with enrolled SSH')} />
                <Text size="xs" c="dimmed">{l('Отображаются только серверы с заранее зарегистрированным SSH-ключом и проверенным отпечатком.', 'Only hosts with pre-enrolled SSH keys and verified host identity are shown.')}</Text>
                <Switch label={l('Подключить к NetBird Cloud', 'Join NetBird Cloud')} checked={join} disabled={busy || uncertain || !canJoinCloud} onChange={e => { setJoin(e.currentTarget.checked); setOrigin(NETBIRD_CLOUD); resetPlan() }} />
                {join && <TextInput label={l('HTTPS-адрес управления NetBird', 'NetBird management HTTPS URL')} value={origin} onChange={e => { setOrigin(e.currentTarget.value); resetPlan() }} disabled={busy || uncertain || !canFixedOrigin} description={canFixedOrigin ? l('Облако NetBird (https://api.netbird.io) или self-hosted.', 'NetBird Cloud (https://api.netbird.io) or self-hosted.') : l('Официальный NetBird Cloud (https://api.netbird.io). Self-hosted fixed-origin пока закрыт отдельным гейтом.', 'Official NetBird Cloud (https://api.netbird.io). Self-hosted fixed-origin remains gated separately.')} />}
                <Group><Button variant="light" leftSection={<TbRefresh />} disabled={busy} onClick={refresh}>{l('Обновить', 'Refresh')}</Button><Button loading={busy && !rows.length} disabled={uncertain || !!pending.length || !netbirdPlanPayload(panel, nodes, join, origin, catalog)} onClick={preview}>{l('Проверить и подготовить план', 'Check and preview')}</Button></Group>
                {!!rows.length && <Stack gap="xs"><Text fw={600}>{l('План', 'Plan')}</Text>{rows.map(row => <Card key={String(row.target)} withBorder padding="sm"><Group justify="space-between"><Text fw={500}>{safeLabel(row.label)}</Text><Badge color="blue">{row.install === true ? l('Установить', 'Install') : l('Уже установлен', 'Already installed')}</Badge></Group><Text size="xs" c="dimmed">NetBird {safeLabel(row.packageVersion) || '—'}</Text>{planReady && plan.applyEnabled === true && row.needsKey === true && typeof row.target === 'string' && (tokenConfigured ? <Text size="xs" c="green" mt="xs">{l('Одноразовый setup-key будет создан и отозван автоматически через API-токен.', 'One-time setup key will be created and revoked automatically via the API token.')}</Text> : <PasswordInput mt="xs" label={l('Одноразовый setup-key NetBird Cloud', 'One-time NetBird Cloud setup key')} autoComplete="new-password" value={keys[row.target] || ''} onChange={e => { const v = e.currentTarget.value; const id = String(row.target); setKeys(old => ({ ...old, [id]: v })) }} />)}</Card>)}</Stack>}
                {planReady && plan.applyEnabled === true && <><Checkbox label={l('Подтверждаю выполнение только на выбранных серверах', 'Confirm execution only on selected servers')} checked={confirmed} onChange={e => setConfirmed(e.currentTarget.checked)} /><Button disabled={!canApply || busy} loading={busy} onClick={apply}>{l('Применить план', 'Apply plan')}</Button></>}
                {uncertain && <Alert color="orange"><Stack gap="xs"><Text>{l('Запрос уже отправлен либо его результат неизвестен. Не отправляйте его повторно.', 'The request was sent or its result is unknown. Do not submit it again.')}</Text><Group>{jobId && <Button size="xs" disabled={busy} onClick={poll}>{l('Проверить задание', 'Check job')}</Button>}{netbirdPlanId(plan.planId) && <Button size="xs" disabled={busy} onClick={() => inspect(plan.planId)}>{l('Статус операции', 'Operation status')}</Button>}</Group></Stack></Alert>}
                {!!result.length && <Stack gap="xs"><Text fw={600}>{l('Результаты', 'Results')}</Text>{result.map(row => <Card key={String(row.target)} withBorder padding="sm"><Text fw={600}>{safeLabel(row.label)}</Text><Text size="sm">{label(row.state)}</Text>{safeLabel(row.overlayAddress) && <Text size="xs">NetBird: {safeLabel(row.overlayAddress)}</Text>}<Text size="xs">{l('Прежние маршруты и DNS', 'Existing routes and DNS')}: {row.routeDnsPreserved === true ? l('сохранены', 'preserved') : l('не подтверждено', 'not confirmed')}</Text>{Object.keys(asRecord(row.paths)).length > 0 && <Text size="xs">{l('TCP: публичный / NetBird', 'TCP: public / NetBird')}: {safeLabel(asRecord(asRecord(row.paths).public).tcp) || '—'} / {safeLabel(asRecord(asRecord(row.paths).overlay).tcp) || '—'}</Text>}</Card>)}</Stack>}
            </Stack>
        </Modal>
        <Modal opened={disconnectOpen} onClose={() => { if (!busy) setDisconnectOpen(false) }} title={l('Отключение и откат NetBird', 'Disconnect and roll back NetBird')} centered>
            <Stack gap="md">
                <Alert color="red">{l('Остановит клиент NetBird на сервере панели (только если клиент установлен этим мастером). Рабочие маршруты и DNS панели будут проверены на сохранность.', 'Stops the NetBird client on the panel host (only if installed by this wizard). Existing panel routes and DNS will be verified.')}</Alert>
                <Checkbox label={l('Полностью удалить пакет netbird и локальное состояние (purge)', 'Completely remove netbird package and local state (purge)')} checked={disconnectPurge} onChange={e => setDisconnectPurge(e.currentTarget.checked)} />
                <Checkbox label={l('Подтверждаю отключение NetBird на сервере панели', 'Confirm disconnecting NetBird on the panel server')} checked={disconnectConfirmed} onChange={e => setDisconnectConfirmed(e.currentTarget.checked)} />
                <Group justify="flex-end">
                    <Button variant="default" disabled={busy} onClick={() => setDisconnectOpen(false)}>{l('Отмена', 'Cancel')}</Button>
                    <Button color="red" disabled={!disconnectConfirmed || busy} loading={busy} onClick={runDisconnect}>{disconnectPurge ? l('Отключить и удалить', 'Disconnect and purge') : l('Отключить', 'Disconnect')}</Button>
                </Group>
            </Stack>
        </Modal></>
}
