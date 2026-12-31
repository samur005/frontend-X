import { ActionIcon, Alert, Badge, Button, Checkbox, Group, Loader, Modal, MultiSelect, Select, Stack, Text, TextInput, Tooltip } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbDownload, TbServer } from 'react-icons/tb'

import { executeMaintenance } from '@pages/dashboard/maintenance/maintenance.api'
import { asRecord, asRows, isJobId, resolveQueuedResult, safeLabel, type Action, type Data } from '@pages/dashboard/maintenance/maintenance.model'
import { QueryKeys } from '@shared/api/hooks'
import { SshEnrollmentFeature } from '../ssh-enrollment/ssh-enrollment.feature'
import { ReserveAutoResult } from '../../tunnels/reserve-auto-result'

const pause = (signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
    if (signal?.aborted) { reject(signal.reason); return }
    const stop = () => { clearTimeout(timer); signal?.removeEventListener('abort', stop); reject(signal?.reason) }
    const timer = setTimeout(() => { signal?.removeEventListener('abort', stop); resolve() }, 1000)
    signal?.addEventListener('abort', stop, { once: true })
})
async function run(action: Action, payload: Data = {}, confirm = false, signal?: AbortSignal) {
    return asRecord(await resolveQueuedResult(await executeMaintenance(action, payload, confirm, signal),
        (id, s) => executeMaintenance('job.status', { id }, false, s), pause, signal, 2200))
}
const rowsOf = (data: Data, key: string) => asRows(data[key])

/** Final step of the existing Create Node dialog. The node record exists, with
 * an assigned profile; a separate SSH-enrollment step can be used without CLI.
 * Nothing is installed until preview plus explicit confirmation. */
export function NodeInstallWizardFeature({ nodeUuid, compact = false }: { nodeUuid: string; compact?: boolean }) {
    const { i18n } = useTranslation()
    const tr = (r: string, e: string) => i18n.language.startsWith('ru') ? r : e
    const query = useQueryClient()
    const mobile = useMediaQuery('(max-width: 640px)')
    const [opened, setOpened] = useState(false)
    const [catalog, setCatalog] = useState<Data>({})
    const [plan, setPlan] = useState<Data | null>(null)
    const [result, setResult] = useState<Data | null>(null)
    const [error, setError] = useState('')
    const [state, setState] = useState<'idle'|'loading'|'planning'|'applying'|'recovering'>('idle')
    const [installPackages, setInstallPackages] = useState(true)
    const [activateFirewall, setActivateFirewall] = useState(true)
    const [hostRemark, setHostRemark] = useState('')
    const [hostInboundUuid, setHostInboundUuid] = useState<string | null>(null)
    const [squadUuids, setSquadUuids] = useState<string[]>([])
    const [publishHost, setPublishHost] = useState(false)
    const [confirmed, setConfirmed] = useState(false)
    const guard = useRef(false)
    const signalRef = useRef<AbortController | null>(null)
    const busy = state !== 'idle'
    const committed = state === 'applying' || state === 'recovering'
    const unfinished = rowsOf(catalog, 'pendingOperations')
    const inbounds = rowsOf(catalog, 'inbounds')
    const squads = rowsOf(catalog, 'squads')
    const valid = catalog.sshEnrolled === true && !unfinished.length && (!publishHost || (!!hostRemark.trim() && !!hostInboundUuid && squadUuids.length > 0))

    function change() { setError(''); setPlan(null); setConfirmed(false); setResult(null) }
    async function refresh(signal?: AbortSignal) {
        setState('loading'); setError('')
        try {
            const response = await run('nodeinstall.catalog', { nodeUuid }, false, signal)
            if (response.status !== 'ok') { setCatalog({}); setError(safeLabel(response.message) || tr('Установка недоступна.', 'Installation unavailable.')); return }
            setCatalog(response)
            setHostInboundUuid(prev => prev && rowsOf(response, 'inbounds').some(i => i.uuid === prev) ? prev : (safeLabel(rowsOf(response, 'inbounds')[0]?.uuid) || null))
        } catch { if (!signal?.aborted) { setCatalog({}); setError(tr('Не удалось получить состояние установщика.', 'Could not load installer status.')) } }
        finally { if (!signal?.aborted) setState('idle') }
    }
    useEffect(() => {
        if (!opened) return
        const abort = new AbortController(); signalRef.current = abort
        setPlan(null); setResult(null); setConfirmed(false)
        void refresh(abort.signal)
        return () => { abort.abort(); signalRef.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [opened, nodeUuid])
    async function preview() {
        if (busy || !valid || guard.current) return
        guard.current = true; change(); setState('planning')
        const abort = new AbortController(); signalRef.current = abort
        try {
            const response = await run('nodeinstall.plan', { nodeUuid, installPackages, activateFirewall,
                hostRemark: publishHost ? hostRemark.trim() : '', hostInboundUuid: publishHost ? hostInboundUuid : null,
                squadUuids: publishHost ? squadUuids : [] }, false, abort.signal)
            if (response.status === 'ok' && isJobId(response.planId)) setPlan(response)
            else setError(safeLabel(response.message) || tr('Проверка не прошла.', 'Preflight failed.'))
        } catch { if(!abort.signal.aborted) setError(tr('Не удалось выполнить проверку; изменений нет.', 'Could not complete preflight; no changes made.')) }
        finally { guard.current = false; if(!abort.signal.aborted) setState('idle') }
    }
    async function invalidate() {
        await Promise.all([query.invalidateQueries({queryKey:QueryKeys.nodes._def}), query.invalidateQueries({queryKey:QueryKeys.hosts._def}), query.invalidateQueries({queryKey:QueryKeys.internalSquads._def})])
    }
    async function apply() {
        const planId=plan?.planId
        if (!isJobId(planId) || !confirmed || busy || guard.current) return
        guard.current=true; setState('applying'); setError(''); setPlan(null); setResult(null); setConfirmed(false)
        try {
            const r=await run('nodeinstall.apply',{planId},true); setResult(r); await invalidate()
            if(r.status!=='ok') { setError(safeLabel(r.message)||tr('Установка не завершена.', 'Installation was not completed.')); if(r.rollback==='manual_required') await refresh() }
        } catch { setResult({status:'unknown'}); setError(tr('Ответ потерян. Не запускайте установку повторно до проверки журнала.', 'Response lost. Do not retry until you check the journal.')) }
        finally { guard.current=false; setState('idle') }
    }
    async function recover(id: unknown) {
        if (!isJobId(id) || busy || guard.current || !confirmed) return
        guard.current=true; setState('recovering'); setError(''); setResult(null)
        try { const r=await run('nodeinstall.recover',{operationId:id},true); setResult(r); await invalidate(); await refresh(); setConfirmed(false); if(r.status==='error') setError(tr('Откат не подтверждён: необходима ручная проверка.', 'Rollback not verified; manual review required.')) }
        catch { setError(tr('Не удалось подтвердить восстановление.', 'Recovery could not be verified.')) }
        finally { guard.current=false; setState('idle') }
    }
    const label=tr('Установить ноду автоматически','Install node automatically')
    const blocked=busy||result?.status==='unknown'||result?.status==='ok'
    return <>
        {compact ? <Tooltip label={label}><ActionIcon aria-label={label} size="lg" color="teal" variant="soft" onClick={()=>setOpened(true)}><TbDownload size={20}/></ActionIcon></Tooltip> :
            <Button leftSection={<TbServer size={18}/>} variant="light" color="teal" onClick={()=>setOpened(true)}>{label}</Button>}
        <Modal opened={opened} onClose={()=>{if(committed) return; signalRef.current?.abort(); setState('idle');setOpened(false)}} title={label} size="lg" fullScreen={mobile}
              closeOnEscape={!committed} closeOnClickOutside={!committed} withCloseButton={!committed}>
            <Stack gap="sm">
                <Alert color="blue">{tr('Мастер работает на новой зарегистрированной ноде. Установка использует проверенный SSH-ключ, текущий профиль ноды и ставит отдельный Docker-стек. Существующие контейнеры не заменяются.','This wizard installs a fresh registered node using pinned SSH, the assigned configuration profile and a separate Docker stack. Existing containers are never replaced.')}</Alert>
                {state==='loading'&&<Group><Loader size="sm"/><Text>{tr('Получение состояния…','Loading status…')}</Text></Group>}
                {catalog.name ? <Group justify="space-between"><Text fw={600}>{safeLabel(catalog.name)} · {safeLabel(catalog.address)}</Text><Badge color={catalog.sshEnrolled===true?'teal':'orange'}>{catalog.sshEnrolled===true?'SSH OK':tr('SSH не настроен','SSH not enrolled')}</Badge></Group> : null}
                {!!catalog.name&&<Text size="sm" c="dimmed">{tr('Профиль','Profile')}: {safeLabel(catalog.profile)} · {inbounds.map(i=>`${safeLabel(i.tag)}:${safeLabel(i.port)}`).join(', ')}</Text>}
                {!!catalog.name&&catalog.sshEnrolled!==true&&<Alert color="orange"><Stack gap="xs">
                    <Text size="sm">{tr('Настройте SSH root один раз, с независимой проверкой отпечатка.','Enroll root SSH once, with independent fingerprint verification.')}</Text>
                    <SshEnrollmentFeature nodeUuid={nodeUuid} nodeName={safeLabel(catalog.name)} onVerified={()=>void refresh()}/>
                </Stack></Alert>}
                {!unfinished.length&&!!catalog.name&&<>
                    <Checkbox disabled={blocked||!!plan} checked={installPackages} onChange={(e)=>{setInstallPackages(e.currentTarget.checked);change()}} label={tr('При необходимости установить Docker, Compose и UFW (Ubuntu/Debian)','Install missing Docker, Compose and UFW (Ubuntu/Debian)')}/>
                    <Checkbox disabled={blocked||!!plan} checked={activateFirewall} onChange={(e)=>{setActivateFirewall(e.currentTarget.checked);change()}} label={tr('Включить UFW на чистом VPS, сохранив SSH','Enable UFW on a fresh VPS, preserving SSH')}/>
                    <Checkbox disabled={blocked||!!plan} checked={publishHost} onChange={(e)=>{setPublishHost(e.currentTarget.checked);change()}} label={tr('Создать хост и добавить в подписку','Create host and add to subscription')}/>
                    {publishHost&&<Stack gap="xs">
                        <TextInput label={tr('Название хоста в подписке','Host name in subscription')} value={hostRemark} maxLength={100} disabled={blocked||!!plan} onChange={e=>{setHostRemark(e.currentTarget.value);change()}}/>
                        <Select label={tr('Входящее подключение','Inbound')} data={inbounds.map(i=>({value:safeLabel(i.uuid),label:`${safeLabel(i.tag)} · ${safeLabel(i.port)}`}))} value={hostInboundUuid} disabled={blocked||!!plan} onChange={v=>{setHostInboundUuid(v);change()}} searchable/>
                        <MultiSelect label={tr('Внутренние сквады','Internal squads')} data={squads.map(s=>({value:safeLabel(s.uuid),label:safeLabel(s.name)}))} value={squadUuids} disabled={blocked||!!plan} onChange={v=>{setSquadUuids(v);change()}} searchable/>
                        <Text size="xs" c="dimmed">{tr('Хост будет виден только этим сквадам. Для общего inbound без доступа мастер потребует отдельный профиль.','The host is visible only to these squads. A shared inbound cannot be added to unrelated squads.')}</Text>
                    </Stack>}
                </>}
                {plan&&<Alert color="teal" title={tr('Проверка пройдена','Preflight passed')}>
                    <Stack gap="xs"><Text size="sm">{safeLabel(plan.address)} · SSH {safeLabel(plan.ipv4)}. {tr('Порт управления','Management port')}: {safeLabel(plan.managementPort)}. {tr('Клиентские TCP-порты','Client TCP ports')}: {Array.isArray(plan.clientPorts)?plan.clientPorts.map(safeLabel).join(', '):'—'}</Text>
                    {plan.selfsteal===true&&<Text size="sm">{tr('Caddy и сертификат ACME для selfsteal, порт 80.','Caddy and ACME certificate for selfsteal, port 80.')}</Text>}
                    {plan.packagesNeeded===true&&<Text size="sm" fw={600}>{tr('Пакеты установятся автоматически и останутся даже при откате.','System packages are installed and retained even after rollback.')}</Text>}
                    {plan.activateFirewall===true&&<Text size="sm" fw={600}>{tr('UFW будет активирован, SSH сохранён, порт управления открыт только IP панели.','UFW will be activated, SSH preserved, and management port restricted to panel IP.')}</Text>}
                    {safeLabel(plan.hostRemark)&&<Text size="sm">{tr('Хост','Host')}: {safeLabel(plan.hostRemark)} · {Array.isArray(plan.squads)?plan.squads.map(safeLabel).join(', '):''}</Text>}
                    <Text size="xs">{tr('Перед изменениями создаётся проверенная резервная копия. Установка может занять несколько минут.','Verified panel backup precedes changes. Installation can take several minutes.')}</Text></Stack>
                </Alert>}
                {(plan||unfinished.length>0)&&<Checkbox checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.currentTarget.checked)} label={unfinished.length?tr('Подтверждаю откат незавершённой операции','Confirm rollback of unfinished operation'):tr('Подтверждаю установку и указанные изменения','Confirm installation and listed changes')}/>}
                {unfinished.map(p=><Alert key={safeLabel(p.id)} color="orange"><Stack gap="xs"><Text>{tr('Незавершённая установка','Unfinished installation')} · {safeLabel(p.stage)}</Text><Button color="orange" variant="light" disabled={!confirmed||busy} onClick={()=>void recover(p.id)}>{tr('Восстановить','Recover')}</Button></Stack></Alert>)}
                {result?.reserveAuto!==undefined&&<ReserveAutoResult value={result?.reserveAuto} tr={tr}/>}
                {result?.status==='ok'&&<Alert color="teal">{result.connected===true?tr('Нода подключена к панели.','Node connected to panel.'):tr('Операция завершена.','Operation finished.')}{result.hostUuid?tr(' Хост добавлен в выбранные сквады.',' Host added to selected squads.'):''}</Alert>}
                {error&&<Alert color="red">{error}{result?.rollback==='complete'?tr(' Откат завершён.',' Rollback completed.'):result?.rollback==='manual_required'?tr(' Нужен ручной откат.',' Manual recovery needed.'):''}</Alert>}
                {committed&&<Group><Loader size="sm"/><Text size="sm">{tr('Выполняется операция. Не открывайте повторную установку.','Operation running. Do not start it again.')}</Text></Group>}
                <Group justify="space-between">
                    <Button variant="default" disabled={busy} onClick={()=>{change();void refresh()}}>{tr('Обновить статус','Refresh status')}</Button>
                    {plan?<Button color="teal" disabled={!confirmed||busy} onClick={()=>void apply()}>{tr('Установить','Install')}</Button>:<Button disabled={!valid||blocked} loading={state==='planning'} onClick={()=>void preview()}>{tr('Проверить','Check')}</Button>}
                </Group>
            </Stack>
        </Modal>
    </>
}
