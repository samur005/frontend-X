import { Alert, Badge, Button, Checkbox, Group, Loader, Modal, MultiSelect, NumberInput, Radio, Select, Stack, Text, TextInput } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { GetNodesCommand } from '@remnawave/backend-contract'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { HiSwitchHorizontal } from 'react-icons/hi'

import { executeMaintenance } from '@pages/dashboard/maintenance/maintenance.api'
import { asRecord, asRows, isJobId, parseCapabilities, resolveQueuedResult, safeLabel, type Action, type Data } from '@pages/dashboard/maintenance/maintenance.model'
import { QueryKeys } from '@shared/api/hooks'

import { SshEnrollmentFeature } from '../ssh-enrollment/ssh-enrollment.feature'

import { isBridgeFormValid, bridgeJobId, type BridgeForm } from './bridge-wizard.model'
import { bridgeRemoveReady, parseRemovePlan, parseRemoveResult, type CascadeRemovePlan, type CascadeRemoveResult } from '../../tunnels/tunnels.model'
import classes from './bridge-wizard.module.css'

type Node = GetNodesCommand.Response['response'][number]
const blank: BridgeForm = { entryUuid: '', exitUuid: '', sourceHostUuid: '', clientPort: 8444, bridgePort: 9999, mode: 'direct', remark: '', squadUuids: [] }
const pause = (signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
    if (signal?.aborted) { reject(signal.reason); return }
    const stop = () => { clearTimeout(timer); signal?.removeEventListener('abort', stop); reject(signal?.reason) }
    const timer = setTimeout(() => { signal?.removeEventListener('abort', stop); resolve() }, 1000)
    signal?.addEventListener('abort', stop, { once: true })
})

async function run(action: Action, payload: Data = {}, confirm = false, signal?: AbortSignal) {
    const initial = await executeMaintenance(action, payload, confirm, signal)
    return asRecord(await resolveQueuedResult(initial, (id, s) => executeMaintenance('job.status', { id }, false, s), pause, signal, 900))
}

/** Host daemon performs the entire operation and fail-closed rollback. Browser
 * submits only IDs, ports and names; no SSH command or credentials. */
export function BridgeWizardFeature({ opened, onClose }: { nodes: Node[] | undefined; opened: boolean; onClose: () => void }) {
    const { i18n } = useTranslation()
    const ru = i18n.language.startsWith('ru')
    const tr = (r: string, e: string) => ru ? r : e
    const mobile = useMediaQuery('(max-width: 640px)')
    const query = useQueryClient()
    const [form, setForm] = useState<BridgeForm>(blank)
    const [catalog, setCatalog] = useState<Data>({})
    const [plan, setPlan] = useState<Data | null>(null)
    const [result, setResult] = useState<Data | null>(null)
    const [state, setState] = useState<'loading' | 'idle' | 'planning' | 'applying' | 'recovering'>('idle')
    const [confirmed, setConfirmed] = useState(false)
    const [removeAvailable, setRemoveAvailable] = useState(false)
    const [removePlan, setRemovePlan] = useState<CascadeRemovePlan | null>(null)
    const [removeConfirmed, setRemoveConfirmed] = useState(false)
    const [removeResult, setRemoveResult] = useState<CascadeRemoveResult | null>(null)
    const [error, setError] = useState('')
    const controller = useRef<AbortController | null>(null)
    const guard = useRef(false)
    const busy = state !== 'idle'
    const committed = state === 'applying' || state === 'recovering'
    const rows = asRows(catalog.nodes)
    const squads = asRows(catalog.squads)
    const incomplete = asRows(catalog.pendingOperations)
    const managedBridges = asRows(catalog.managedBridges)
    const entry = rows.find(n => n.uuid === form.entryUuid)
    const exit = rows.find(n => n.uuid === form.exitUuid)
    const sources = asRows(entry?.sources)
    const options = rows.map(n => ({ value: safeLabel(n.uuid), label: `${safeLabel(n.name)} · ${safeLabel(n.address)}${n.resolvedIpv4 && n.resolvedIpv4 !== n.address ? ` → ${safeLabel(n.resolvedIpv4)}` : ''}` }))
    const entryOptions = options.filter(n => asRows(rows.find(r => r.uuid === n.value)?.sources).length > 0 && n.value !== form.exitUuid)
        .map(n => ({ ...n, label: `${n.label} · ${safeLabel(rows.find(r => r.uuid === n.value)?.sourceCount) || asRows(rows.find(r => r.uuid === n.value)?.sources).length} ${tr('шабл.', 'templates')}` }))
    const sshMissing = (entry && entry.sshEnrolled !== true) || (exit && exit.sshEnrolled !== true)
    const valid = isBridgeFormValid(form) && !!entry && !!exit && sources.some(s => s.uuid === form.sourceHostUuid) && form.squadUuids.every(id => squads.some(s => s.uuid === id))

    function update(patch: Partial<BridgeForm>) {
        setForm(prev => ({ ...prev, ...patch }))
        setPlan(null); setResult(null); setConfirmed(false); setError('')
    }

    async function refresh(signal?: AbortSignal) {
        setState('loading'); setError('')
        try {
            const caps = parseCapabilities(await run('capabilities', {}, false, signal).catch(() => ({})))
            setRemoveAvailable(bridgeRemoveReady(caps))
            const response = await run('bridge.catalog', {}, false, signal)
            if (response.status !== 'ok') { setCatalog({}); setError(safeLabel(response.message) || tr('Каталог недоступен.', 'Catalog unavailable.')); return }
            setCatalog(response)
        } catch { if (!signal?.aborted) { setCatalog({}); setError(tr('Сервис мостов не отвечает. Проверьте обновление панели.', 'Bridge service unavailable. Check the panel update.')) } }
        finally { if (!signal?.aborted) setState('idle') }
    }

    useEffect(() => {
        if (!opened) return
        const abort = new AbortController()
        controller.current = abort
        setPlan(null); setResult(null); setConfirmed(false)
        void refresh(abort.signal)
        return () => { abort.abort(); controller.current = null }
        // The modal keeps the form independent of periodic node list refreshes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [opened])

    function close() {
        if (committed) return
        controller.current?.abort(); setState('idle'); onClose()
    }

    async function preview() {
        if (!valid || busy || incomplete.length || guard.current) return
        guard.current = true
        setError(''); setPlan(null); setResult(null); setConfirmed(false); setState('planning')
        const abort = new AbortController(); controller.current = abort
        try {
            const response = await run('bridge.plan', form, false, abort.signal)
            if (response.status !== 'ok' || !bridgeJobId(response.planId)) setError(safeLabel(response.message) || tr('Проверка не прошла.', 'Preflight failed.'))
            else setPlan(response)
        } catch { if (!abort.signal.aborted) setError(tr('Не удалось выполнить проверку. Изменений нет.', 'Could not complete preflight. No changes were made.')) }
        finally { if (!abort.signal.aborted) setState('idle'); guard.current = false }
    }

    async function invalidate() {
        await Promise.all([
            query.invalidateQueries({ queryKey: QueryKeys.nodes._def }),
            query.invalidateQueries({ queryKey: QueryKeys.hosts._def }),
            query.invalidateQueries({ queryKey: QueryKeys.configProfiles._def }),
            query.invalidateQueries({ queryKey: QueryKeys.internalSquads._def })
        ])
    }

    async function apply() {
        const planId = plan?.planId
        if (!bridgeJobId(planId) || !confirmed || busy || guard.current) return
        guard.current = true
        setState('applying'); setError(''); setResult(null); setPlan(null); setConfirmed(false)
        try {
            const response = await run('bridge.apply', { planId }, true)
            setResult(response)
            if (response.status !== 'ok') setError(safeLabel(response.message) || tr('Мост не создан. Проверьте результат отката.', 'Bridge was not created. Review rollback.'))
            await invalidate()
            if (response.status === 'ok') setForm(blank)
            if (response.rollback === 'manual_required') await refresh()
        } catch {
            setError(tr('Связь с сервисом прервана. Статус операции неизвестен: не повторяйте применение, проверьте список незавершённых операций.', 'Connection lost. Operation state is unknown: do not retry apply; check unfinished operations.'))
            setResult({ status: 'unknown' })
        } finally { setState('idle'); guard.current = false }
    }

    async function recover(id: unknown) {
        if (!bridgeJobId(id) || busy || guard.current) return
        guard.current = true; setState('recovering'); setError(''); setResult(null)
        try { const response = await run('bridge.recover', { operationId: id }, true); setResult(response); await invalidate(); await refresh() }
        catch { setError(tr('Не удалось подтвердить восстановление. Не запускайте новый мост до проверки журнала.', 'Recovery could not be verified. Do not start a new bridge before reviewing the journal.')) }
        finally { setState('idle'); guard.current = false }
    }

    async function planBridgeRemove(id: unknown) {
        if (!bridgeJobId(id) || busy || guard.current) return
        guard.current = true; setState('planning'); setError(''); setRemovePlan(null); setRemoveConfirmed(false); setRemoveResult(null)
        try {
            const response = await run('bridge.remove.plan', { operationId: id }, false)
            const parsed = parseRemovePlan(response)
            if (parsed) setRemovePlan(parsed)
            else setError(safeLabel(response.message) || tr('Не удалось подготовить план удаления моста.', 'Could not prepare bridge removal plan.'))
        } catch { setError(tr('Не удалось проверить удаление моста.', 'Could not preview bridge removal.')) }
        finally { setState('idle'); guard.current = false }
    }

    async function applyBridgeRemove() {
        if (!removePlan || !removeConfirmed || busy || guard.current) return
        guard.current = true; const pid = removePlan.planId
        setState('applying'); setError(''); setRemovePlan(null); setRemoveConfirmed(false)
        try {
            const response = await run('bridge.remove.apply', { planId: pid }, true)
            const parsed = parseRemoveResult(response)
            if (parsed) setRemoveResult(parsed)
            if (response.status !== 'ok' && !(parsed && response.status === 'intervention_required')) setError(safeLabel(response.message) || tr('Удаление моста завершено не полностью.', 'Bridge removal did not complete cleanly.'))
            await invalidate(); await refresh()
        } catch { setError(tr('Не удалось подтвердить удаление моста. Проверьте журнал.', 'Bridge removal could not be verified. Review the journal.')) }
        finally { setState('idle'); guard.current = false }
    }

    const blocked = busy || !!incomplete.length || result?.status === 'unknown'
    const description = (result?.status === 'ok' && result.ssProbe === true && result.vlessProbe === true)
    return (
        <Modal opened={opened} onClose={close} title={tr('Серверный мост → подписка', 'Server bridge → subscription')}
            size="lg" fullScreen={mobile} closeOnClickOutside={!committed} closeOnEscape={!committed}
            withCloseButton={!committed} closeButtonProps={{'aria-label': tr('Закрыть', 'Close')}} classNames={{ content: classes.content, body: classes.body }}>
            <div className={classes.layout}>
                <div className={classes.scroll} tabIndex={0} aria-label={tr('Настройки моста', 'Bridge settings')}>
                    <Stack gap="sm">
                        <Alert color="blue" icon={<HiSwitchHorizontal size={20} />}>
                            {tr('Отдельное клиентское подключение и Shadowsocks между нодами. Мастер не меняет существующие хосты или их маршруты. Возможна краткая перезагрузка Xray двух нод.', 'A separate client inbound and Shadowsocks between nodes. Existing hosts and their routes are unchanged. Xray on both nodes may briefly reconnect.')}
                        </Alert>
                        {state === 'loading' && <Group><Loader size="sm" /><Text size="sm">{tr('Загрузка нод, хостов и сквадов…', 'Loading nodes, hosts and squads…')}</Text></Group>}
                        {state !== 'loading' && !rows.length && !error && <Alert color="orange">{tr('Нет доступных нод: требуются online, публичный IPv4 или DNS с одним публичным IPv4 и отдельные профили DIRECT/BLOCK.', 'No eligible nodes: online, public IPv4 or DNS resolving to exactly one public IPv4, and exclusive DIRECT/BLOCK profiles are required.')}</Alert>}
                        {!!incomplete.length && <Alert color="red" title={tr('Незавершённая операция', 'Unfinished operation')}>
                            <Stack gap="xs"><Text size="sm">{tr('Сначала завершите откат. Существующие настройки не будут перезаписаны при конфликте.', 'Recover first. Unrelated existing configuration is not overwritten in case of conflict.')}</Text>
                            {incomplete.map(item => <Button key={safeLabel(item.id)} disabled={busy} color="red" variant="light" onClick={() => void recover(item.id)}>{tr('Восстановить', 'Recover')} {safeLabel(item.id).slice(0,8)}</Button>)}</Stack>
                        </Alert>}
                        {!!managedBridges.length && <Alert color="gray" title={tr('Настроенные мосты', 'Managed bridges')}>
                            <Stack gap="xs">{managedBridges.map(item => isJobId(item.operationId) && <Group key={item.operationId} justify="space-between" wrap="wrap">
                                <Group gap="xs"><Text size="sm">{safeLabel(item.remark) || item.operationId.slice(0, 8)}</Text>{item.status === 'remove_intervention_required' && <Badge size="xs" color="orange">{tr('Требуется вмешательство', 'Intervention required')}</Badge>}</Group>
                                {removeAvailable && <Button size="xs" color="red" variant="light" disabled={busy} onClick={() => void planBridgeRemove(item.operationId)}>{tr('Удалить каскад', 'Remove cascade')}</Button>}
                            </Group>)}</Stack>
                        </Alert>}
                        {removePlan && <Alert color={removePlan.interventionCount > 0 ? 'orange' : 'red'} title={tr('Подтверждение удаления моста', 'Confirm bridge removal')}>
                            <Stack gap="xs">
                                <Text size="sm" fw={500}>{removePlan.remark || removePlan.operationId.slice(0, 8)}</Text>
                                <Text size="xs">{removePlan.message}</Text>
                                <Stack gap={4}>{removePlan.items.map((item, i) => <Group key={i} justify="space-between" wrap="wrap"><Text size="xs">{item.label}{item.reason ? ' — ' + item.reason : ''}</Text><Badge size="xs" color={item.state === 'intervention_required' ? 'orange' : item.state === 'already_removed' ? 'gray' : 'red'}>{item.state === 'intervention_required' ? tr('Требуется вмешательство', 'Intervention required') : item.state === 'already_removed' ? tr('Уже удалён', 'Already removed') : tr('Будет удалён', 'Will remove')}</Badge></Group>)}</Stack>
                                <Checkbox disabled={busy} checked={removeConfirmed} onChange={v => setRemoveConfirmed(v.currentTarget.checked)} label={tr('Подтверждаю бэкап БД и удаление перечисленных объектов моста', 'Confirm DB backup and removal of listed bridge objects')} />
                                <Group gap="xs"><Button size="xs" color="red" disabled={busy || !removeConfirmed} onClick={() => void applyBridgeRemove()}>{tr('Подтвердить удаление', 'Confirm removal')}</Button><Button size="xs" variant="default" disabled={busy} onClick={() => { setRemovePlan(null); setRemoveConfirmed(false) }}>{tr('Отмена', 'Cancel')}</Button></Group>
                            </Stack>
                        </Alert>}
                        {removeResult && <Alert color={removeResult.status === 'ok' ? 'teal' : 'orange'} title={removeResult.status === 'ok' ? tr('Мост удалён', 'Bridge removed') : tr('Требуется вмешательство', 'Intervention required')}>
                            <Stack gap="xs">
                                {removeResult.message && <Text size="sm">{removeResult.message}</Text>}
                                <Group gap="xs" wrap="wrap">
                                    <Badge color={removeResult.verification.panelClean ? 'teal' : 'orange'}>{removeResult.verification.panelClean ? tr('Панель очищена', 'Panel clean') : tr('Остались объекты в панели', 'Panel leftovers')}</Badge>
                                    <Badge color={removeResult.verification.firewallMarkersGone ? 'teal' : 'orange'}>{removeResult.verification.firewallMarkersGone ? tr('Firewall очищен', 'Firewall clean') : tr('Остались правила firewall', 'Firewall leftovers')}</Badge>
                                    <Badge color={removeResult.verification.portsClosed ? 'teal' : 'orange'}>{removeResult.verification.portsClosed ? tr('Порты закрыты', 'Ports closed') : tr('Порты ещё заняты', 'Ports still open')}</Badge>
                                    {removeResult.archived && <Badge color="blue">{tr('Журнал в архиве', 'Journal archived')}</Badge>}
                                </Group>
                                <Stack gap={4}>{removeResult.items.map((item, i) => <Group key={i} justify="space-between" wrap="wrap"><Text size="xs">{item.label}{item.reason ? ' — ' + item.reason : ''}</Text><Badge size="xs" color={item.status === 'removed' ? 'teal' : item.status === 'already_removed' ? 'gray' : 'orange'}>{item.status === 'removed' ? tr('Удалён', 'Removed') : item.status === 'already_removed' ? tr('Уже удалён', 'Already removed') : tr('Требуется вмешательство', 'Intervention required')}</Badge></Group>)}</Stack>
                            </Stack>
                        </Alert>}
                        <Select label={tr('Входная нода', 'Entry node')} searchable disabled={blocked} data={entryOptions} value={form.entryUuid || null}
                            onChange={v => update({ entryUuid: v || '', sourceHostUuid: '' })} description={tr('Куда подключается клиент (online, отдельный профиль)', 'Where clients connect (online, exclusive profile)')} />
                        <Select label={tr('Выходная нода', 'Exit node')} searchable disabled={blocked} data={options.filter(n => n.value !== form.entryUuid)} value={form.exitUuid || null}
                            onChange={v => update({ exitUuid: v || '' })} description={tr('Откуда выходит выбранный трафик', 'Where selected traffic exits')} />
                        <Select label={tr('Исходный хост (шаблон)', 'Source host (template)')} disabled={blocked || !entry} searchable
                            data={sources.map(s => ({ value: safeLabel(s.uuid), label: `${safeLabel(s.name)} · ${safeLabel(s.port)}${s.hidden === true ? ` · ${tr('скрыт', 'hidden')}` : ''}${s.disabled === true ? ` · ${tr('отключён', 'disabled')}` : ''}` }))}
                            value={form.sourceHostUuid || null} onChange={v => update({ sourceHostUuid: v || '' })}
                            description={tr('Обычный VLESS TCP REALITY без каскада; скрытые и отключённые хосты можно использовать только как шаблоны, их видимость не меняется. Новый хост использует публичный IPv4 входной ноды.', 'Direct VLESS TCP REALITY; hidden and disabled hosts can be templates only, their visibility never changes. A separate host uses the entry public IPv4.')} />
                        {sshMissing && <Alert color="orange"><Stack gap="xs">
                            <Text size="sm">{tr('Настройте SSH root на выбранных нодах один раз, с независимой проверкой отпечатка.', 'Enroll root SSH once on selected nodes, with independent host fingerprint verification.')}</Text>
                            {entry?.sshEnrolled !== true && typeof entry?.uuid === 'string' && <SshEnrollmentFeature nodeUuid={entry.uuid} nodeName={safeLabel(entry.name)} onVerified={()=>void refresh()}/>}
                            {exit?.sshEnrolled !== true && typeof exit?.uuid === 'string' && <SshEnrollmentFeature nodeUuid={exit.uuid} nodeName={safeLabel(exit.name)} onVerified={()=>void refresh()}/>}
                        </Stack></Alert>}
                        {!!rows.length && !entryOptions.length && <Text size="sm" c="dimmed">{tr('Нет подходящих шаблонов: нужен обычный VLESS TCP REALITY inbound без каскада.', 'No compatible templates: a direct VLESS TCP REALITY inbound without a cascade is required.')}</Text>}
                        <TextInput label={tr('Название в подписке', 'Subscription name')} value={form.remark} maxLength={100} disabled={blocked} onChange={e => update({ remark: e.currentTarget.value })} placeholder={tr('🇷🇺 ⇄ 🇫🇮 Финляндия', '🇷🇺 ⇄ 🇫🇮 Finland')} />
                        <MultiSelect label={tr('Сквады подписки', 'Subscription squads')} searchable clearable disabled={blocked} maxValues={32}
                            data={squads.map(s => ({ value: safeLabel(s.uuid), label: `${safeLabel(s.name)} (${safeLabel(s.members) || '0'})` }))} value={form.squadUuids} onChange={v => update({ squadUuids: v })}
                            description={tr('Только эти сквады получают новый хост; существующие записи сохраняются.', 'Only these squads receive the new host; existing entries remain.')} />
                        <Radio.Group label={tr('Маршрутизация', 'Routing')} value={form.mode} onChange={v => update({ mode: v === 'bridge' ? 'bridge' : 'direct' })}>
                            <Stack mt="xs" gap="xs"><Radio disabled={blocked} value="direct" label={tr('RU напрямую, остальной трафик через мост', 'RU direct, other traffic via bridge')} />
                                <Radio disabled={blocked} value="bridge" label={tr('RU через мост, остальное по политике исходного inbound', 'RU via bridge, other routing follows source inbound')} /></Stack>
                        </Radio.Group>
                        <NumberInput label={tr('Новый клиентский порт TCP', 'New client TCP port')} disabled={blocked} min={1024} max={65535} value={form.clientPort} allowDecimal={false} onChange={v => update({ clientPort: v })} />
                        <NumberInput label={tr('Порт моста TCP/UDP', 'Bridge TCP/UDP port')} disabled={blocked} min={1024} max={65535} value={form.bridgePort} allowDecimal={false} onChange={v => update({ bridgePort: v })} />
                        <Text size="xs" c="dimmed">{tr('DNS-имена проверяются на единственный публичный IPv4 при проверке и применении. SSH root с сохранёнными ключами rr нужен для обеих нод. Проверяются порты, UFW и внешний IP; перед изменениями создаётся бэкап.', 'DNS names must resolve to one public IPv4 at preview and apply. Both nodes require saved root SSH keys in rr. Free ports, UFW and public egress IP are checked; a verified backup is created first.')}</Text>
                        {!!error && <Alert color="red" title={tr('Проверка/операция', 'Check/operation')}>{error}</Alert>}
                        {!!plan && <Alert color="green" title={tr('Проверка пройдена', 'Preflight passed')}>
                            <Stack gap="xs"><Text size="sm">{safeLabel(plan.entry)} ({safeLabel(plan.entryIpv4)}:{safeLabel(plan.clientPort)}) → {safeLabel(plan.exit)} ({safeLabel(plan.exitIpv4)}:{safeLabel(plan.bridgePort)})</Text>
                            <Text size="sm">{tr('Хост:', 'Host:')} {safeLabel(plan.remark)}</Text><Text size="sm">{tr('Сквады:', 'Squads:')} {Array.isArray(plan.squads) ? plan.squads.map(v => safeLabel(v)).join(', ') : ''}</Text>
                            <Text size="xs">{tr('План действует 5 минут. Будет создан отдельный служебный аккаунт моста и временная тестовая подписка. Хост станет видим после проверки Shadowsocks и VLESS; при ошибке мастер откатит свои изменения.', 'Plan valid for 5 minutes. A dedicated bridge account and temporary test subscription will be created. Host is published after Shadowsocks and VLESS checks; failures trigger rollback.')}</Text>
                            <Checkbox checked={confirmed} onChange={e => setConfirmed(e.currentTarget.checked)} disabled={busy} label={tr('Подтверждаю бэкап, новые порты и возможное короткое переподключение', 'Confirm backup, new ports and possible brief reconnect')} />
                            </Stack>
                        </Alert>}
                        {description && <Alert color="green" title={tr('Мост создан и добавлен в подписку', 'Bridge created and added to subscription')}>
                            <Stack gap="xs"><Group><Badge color="green">Shadowsocks ✓</Badge><Badge color="green">VLESS REALITY ✓</Badge></Group><Text size="sm">{safeLabel(result.remark)}</Text>
                            <Text size="xs">{tr('Проверен новый хост из временной подписки и внешний IP; RU-маршрут проверен по конфигурации. Хост доступен выбранным сквадам.', 'New host tested from a temporary subscription and egress IP verified; RU routing verified in config. Host is visible to the selected squads.')}</Text></Stack>
                        </Alert>}
                        {result?.status === 'error' && <Alert color={result.rollback === 'complete' || result.rollback === 'not_needed' ? 'orange' : 'red'}>
                            {result.rollback === 'complete' ? tr('Изменения моста отменены.', 'Bridge changes rolled back.') : result.rollback === 'not_needed' ? tr('Изменения не начинались.', 'No changes were started.') : tr('Откат не подтверждён полностью. Нужна проверка журнала.', 'Rollback not fully confirmed. Review the journal.')}
                        </Alert>}
                        {state === 'applying' && <Alert color="blue"><Group><Loader size="sm"/><Text size="sm">{tr('Бэкап → выход → вход → проверка подписки → сквады. Не закрывайте окно.', 'Backup → exit → entry → subscription test → squads. Keep this window open.')}</Text></Group></Alert>}
                    </Stack>
                </div>
                <div className={classes.footer}>
                    <Button variant="default" onClick={close} disabled={committed}>{tr('Закрыть', 'Close')}</Button>
                    {plan ? <Button disabled={!confirmed || busy} onClick={() => void apply()}>{tr('Создать и добавить в подписку', 'Create and add to subscription')}</Button> :
                        <Button disabled={!valid || blocked || !!description || !!sshMissing} loading={state === 'planning'} onClick={() => void preview()}>{tr('Проверить', 'Preview')}</Button>}
                    {(error || description) && !busy && <Button variant="light" onClick={() => { setResult(null); setPlan(null); setConfirmed(false); void refresh() }}>{tr('Обновить', 'Refresh')}</Button>}
                </div>
            </div>
        </Modal>
    )
}
