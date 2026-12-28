import { Alert, Badge, Button, Checkbox, Group, Loader, MultiSelect, Select, Stack, Text, Textarea } from '@mantine/core'
import { useState, useRef } from 'react'
import { modals } from '@mantine/modals'
import { useTranslation } from 'react-i18next'
import { TbRefresh } from 'react-icons/tb'
import { executeMaintenance } from '@pages/dashboard/maintenance/maintenance.api'
import { asRecord, asRows, isJobId, resolveQueuedResult, safeLabel, type Action, type Data } from '@pages/dashboard/maintenance/maintenance.model'
import { SshEnrollmentFeature } from '../ssh-enrollment/ssh-enrollment.feature'
import { parseWarpDomains, presetState, toggleWarpPreset, WARP_DOMAIN_LIMIT, WARP_DOMAIN_PRESETS } from './warp-domain-presets.model'

const delay = () => new Promise<void>(resolve => setTimeout(resolve, 1000))
async function run(action: Action, payload: Data = {}, confirm = false) {
    return asRecord(await resolveQueuedResult(await executeMaintenance(action, payload, confirm),
        (id, signal) => executeMaintenance('job.status', { id }, false, signal), delay, undefined, 900))
}
type Operation = 'service' | 'restart' | 'route-add' | 'route-update' | 'route-remove'

/** One selected node; actions use only the fixed, admin-only maintenance API. */
export function WarpNativePanel({nodeUuid, nodeName}: {nodeUuid: string; nodeName: string}) {
    const {i18n}=useTranslation()
    const tr=(r:string,e:string)=>i18n.language.startsWith('ru')?r:e
    const [status,setStatus]=useState<Data|null>(null)
    const [plan,setPlan]=useState<Data|null>(null)
    const [result,setResult]=useState<Data|null>(null)
    const [error,setError]=useState('')
    const [busy,setBusy]=useState(false)
    const [confirmed,setConfirmed]=useState(false)
    const [op,setOp]=useState<Operation>('service')
    const [active,setActive]=useState(false)
    const [autostart,setAutostart]=useState(false)
    const [watch,setWatch]=useState('0')
    const [domains,setDomains]=useState('')
    const [inbounds,setInbounds]=useState<string[]>([])
    const lock=useRef(false)
    const domainList=parseWarpDomains(domains)
    const remote=asRecord(status?.remote)
    const rows=asRows(status?.inbounds)
    const pending=asRows(status?.pendingOperations)
    const labels:Record<Operation,string>={
        service:tr('Настроить службу и watchdog','Configure service and watchdog'),
        restart:tr('Перезапустить интерфейс WARP','Restart WARP interface'),
        'route-add':tr('Добавить маршрутизацию в профиль','Add profile routing'),
        'route-update':tr('Изменить домены и входящие подключения','Edit domains and inbounds'),
        'route-remove':tr('Удалить маршрут, созданный панелью','Remove panel-managed routing')
    }
    const formChanged=()=>{setPlan(null);setResult(null);setConfirmed(false);setError('')}
    const withLock=async(fn:()=>Promise<void>)=>{
        if(lock.current)return
        lock.current=true;setBusy(true);setError('')
        try{await fn()}catch{setError(tr('Не удалось подтвердить результат. Обновите состояние, не повторяйте применение вслепую.','Result not confirmed. Refresh status; do not retry an uncertain operation.'))}
        finally{lock.current=false;setBusy(false)}
    }
    async function refresh(check=false){
        const r=await run(check?'warp.check':'warp.status',{nodeUuid})
        setStatus(null);setPlan(null);setConfirmed(false)
        if(r.status!=='ok'){setError(safeLabel(r.message)||tr('Для этой ноды SSH или WARP недоступны.','SSH or WARP unavailable.'));return}
        setStatus(r)
        const s=asRecord(r.remote)
        setActive(s.active===true);setAutostart(s.autostart===true);setWatch(typeof s.watchdogMinutes==='number'?String(s.watchdogMinutes):'0')
        setDomains(Array.isArray(r.domains)&&r.domains.length?r.domains.map(safeLabel).join('\n'):Array.isArray(r.defaultDomains)?r.defaultDomains.map(safeLabel).join('\n'):'')
        const tags=Array.isArray(r.routedInbounds)?r.routedInbounds:[]
        setInbounds(asRows(r.inbounds).filter(i=>tags.includes(i.tag)).map(i=>safeLabel(i.uuid)));setOp('service')
    }
    const options=[
        {value:'service',label:labels.service,disabled:remote.manageable!==true},
        {value:'restart',label:labels.restart,disabled:remote.manageable!==true||remote.active!==true},
        {value:'route-add',label:labels['route-add'],disabled:remote.manageable!==true||remote.active!==true||remote.autostart!==true||remote.guardLoaded!==true||status?.routePresent!==false},
        {value:'route-update',label:labels['route-update'],disabled:remote.manageable!==true||remote.active!==true||remote.autostart!==true||remote.guardLoaded!==true||status?.routeManaged!==true},
        {value:'route-remove',label:labels['route-remove'],disabled:status?.routeManaged!==true}
    ]
    const valid=!!status&&status.exclusive===true&&!pending.length&&options.some(x=>x.value===op&&!x.disabled)
    async function preview(){
        const editsDomains=op==='route-add'||op==='route-update'
        if(editsDomains&&!domainList.valid)return
        const route=editsDomains||op==='route-remove'
        const r=await run('warp.plan',{nodeUuid,operation:op,active:route?remote.active:active,autostart:route?remote.autostart:autostart,
            watchdogMinutes:route?remote.watchdogMinutes:Number(watch),
            domains:editsDomains?domainList.domains:[],
            inbounds:(op==='route-add'||op==='route-update')?inbounds:[]})
        if(r.status==='ok'&&isJobId(r.planId)){setPlan(r);setConfirmed(false)}
        else setError(safeLabel(r.message)||tr('Проверка WARP не прошла; изменений нет.','WARP preflight failed; no changes made.'))
    }
    async function apply(){
        if(!isJobId(plan?.planId)||!confirmed)return
        const planId=plan.planId;setPlan(null);setConfirmed(false)
        const r=await run('warp.apply',{planId},true);setResult(r)
        await refresh()
        if(r.status!=='ok') setError(safeLabel(r.message)||tr('Операция WARP завершилась ошибкой.','WARP operation failed.'))
    }
    return <Stack gap="sm">
        <Text size="sm" c="dimmed">{tr('Нативный WireGuard-интерфейс warp. Только выбранные домены и входящие подключения Xray; системный маршрут по умолчанию не меняется.','Native WireGuard warp interface. Selected Xray domains and inbounds only; default system route remains unchanged.')}</Text>
        <SshEnrollmentFeature nodeUuid={nodeUuid} nodeName={nodeName}/>
        <Group wrap="wrap"><Button size="sm" variant="light" leftSection={<TbRefresh size={16}/>} disabled={busy} onClick={()=>void withLock(()=>refresh())}>{tr('Обновить состояние','Refresh status')}</Button>
            <Button size="sm" variant="light" disabled={busy||remote.active!==true||remote.guardLoaded!==true} onClick={()=>void withLock(()=>refresh(true))}>{tr('Проверить выход через WARP','Check WARP egress')}</Button></Group>
        <Alert color="blue">{tr('Первичная установка/удаление: SSH на выбранной ноде → rr → 6 → 1/2. Установщик меняет пакеты и DNS, поэтому пока запускается только вручную. Лицензию WARP+ вводите только в терминале ноды. После установки проверенной версии управление службой, автозапуском, watchdog и маршрутом доступно здесь.','Initial install/uninstall: selected node SSH → rr → 6 → 1/2. The installer changes packages and DNS; it remains manual. Enter a WARP+ license only in the node terminal. Service, autostart, watchdog and profile routing can be managed here after verified installation.')}</Alert>
        {busy&&<Group><Loader size="sm"/><Text size="sm">{tr('Операция выполняется…','Operation in progress…')}</Text></Group>}
        {error&&<Alert color="red">{error}</Alert>}
        {status&&<>
            <Group gap="xs" wrap="wrap">
                {[[tr('Установлен','Installed'),remote.installed],[tr('Интерфейс','Interface'),remote.active],[tr('Автозапуск','Autostart'),remote.autostart],[tr('Kill-switch','Kill-switch'),remote.guardLoaded],[tr('Проверенная версия','Reviewed version'),remote.manageable]].map(([label,on])=><Badge key={String(label)} color={on===true?'teal':'gray'}>{String(label)}: {on===true?tr('да','yes'):tr('нет','no')}</Badge>)}
            </Group>
            <Text size="sm" c="dimmed">{tr('Watchdog','Watchdog')}: {typeof remote.watchdogMinutes==='number'?(remote.watchdogMinutes===0?tr('выкл.','off'):`${remote.watchdogMinutes} ${tr('мин','min')}`):tr('неизвестный формат','unknown format')}. {tr('Профиль','Profile')}: {safeLabel(status.profile)||'—'}</Text>
            {status.probe!==undefined&&<Alert color={asRecord(status.probe).connected===true?'teal':'yellow'}>{asRecord(status.probe).connected===true?tr('Cloudflare подтверждает WARP','Cloudflare confirms WARP'):tr('Выход через WARP не подтверждён','WARP egress not confirmed')} · {safeLabel(asRecord(status.probe).mode)}</Alert>}
            {status.exclusive!==true&&<Alert color="orange">{tr('Для безопасных изменений нужен отдельный профиль Xray, назначенный только этой ноде.','A dedicated Xray profile assigned only to this node is required.')}</Alert>}
            {pending.map(p=>isJobId(p.id)&&<Alert key={p.id} color="orange">{tr('Незавершённая операция','Unfinished operation')}: {safeLabel(p.stage)}<Button mt="xs" size="xs" color="orange" disabled={busy} onClick={()=>modals.openConfirmModal({title:tr('Восстановить WARP?','Restore WARP?'),children:<Text size="sm">{tr('Будут восстановлены только известные предыдущие настройки выбранной ноды. При конфликте с другими изменениями операция будет остановлена.','Only the known previous settings of the selected node will be restored. Conflicting changes stop recovery.')}</Text>,labels:{confirm:tr('Восстановить','Restore'),cancel:tr('Отмена','Cancel')},onConfirm:()=>{setResult(null);void withLock(async()=>{const r=await run('warp.recover',{operationId:p.id},true);setResult(r);await refresh()})}})}>{tr('Восстановить предыдущие настройки','Restore previous settings')}</Button></Alert>)}
            <Select label={tr('Операция','Operation')} value={op} data={options} disabled={busy} allowDeselect={false} onChange={v=>{if(v){setOp(v as Operation);if(v==='restart')setActive(true);formChanged()}}}/>
            {(op==='service'||op==='restart')&&<>
                <Checkbox label={tr('Интерфейс включён','Interface running')} checked={active} disabled={busy||op==='restart'} onChange={e=>{setActive(e.currentTarget.checked);if(!e.currentTarget.checked)setWatch('0');formChanged()}}/>
                <Checkbox label={tr('Автозапуск после перезагрузки','Start on boot')} checked={autostart} disabled={busy} onChange={e=>{setAutostart(e.currentTarget.checked);formChanged()}}/>
                <Select label={tr('Автовосстановление (watchdog на ноде)','Automatic recovery (node watchdog)')} disabled={busy||!active} value={watch} allowDeselect={false}
                    data={[{value:'0',label:tr('Отключено','Off')},...[5,10,15,30].map(v=>({value:String(v),label:`${v} ${tr('мин','min')}`}))]} onChange={v=>{if(v!==null){setWatch(v);formChanged()}}}/>
                {status.routePresent===true&&<Alert color="yellow">{tr('Перед отключением интерфейса или автозапуска удалите привязку WARP из профиля. Перезапуск может кратковременно прервать WARP-трафик.','Remove the WARP routing rule before disabling the interface or autostart. Restart can interrupt WARP traffic briefly.')}</Alert>}
            </>}
            {(op==='route-add'||op==='route-update')&&<>
                <Text fw={600} size="sm">{tr('Готовые списки доменов','Domain presets')}</Text>
                <Text size="xs" c="dimmed">{tr('Выбирайте несколько списков галочками. Домены добавляются или удаляются в поле ниже, остальные сохраняются. Изменения не применяются без проверки и подтверждения. Списки используют доменные суффиксы и не охватывают все IP-адреса приложения.','Select multiple presets independently. Domains are added/removed in the field below; other entries remain. Changes are not applied without preview and approval. Domain suffixes do not cover every application IP.')}</Text>
                <Stack gap="xs">
                    {WARP_DOMAIN_PRESETS.map(p=>{const state=presetState(domainList.domains,p);return <Checkbox key={p.id} checked={state.checked} indeterminate={state.indeterminate} disabled={busy}
                        label={`${p.name} · ${p.domains.length}`} description={<Stack gap={2}><Text size="xs" c="dimmed">{tr(p.ru,p.en)}</Text><Text size="xs" style={{overflowWrap:'anywhere'}}>{p.domains.join(', ')}</Text></Stack>}
                        onChange={e=>{setDomains(toggleWarpPreset(domains,p.id,e.currentTarget.checked));formChanged()}}/>})}
                </Stack>
                <Textarea label={tr('Домены, включая собственные (по одному в строке)','Domains, including custom (one per line)')} value={domains} maxLength={8192} minRows={4} disabled={busy} description={`${domainList.domains.length} / ${WARP_DOMAIN_LIMIT} ${tr('уникальных доменов','unique domains')}`}
                    error={domainList.invalid.length?`${tr('Некорректные DNS-имена','Invalid DNS names')}: ${domainList.invalid.join(', ')}`:domainList.domains.length>WARP_DOMAIN_LIMIT?tr('Не более 32 доменов','Maximum 32 domains'):undefined}
                    onChange={e=>{setDomains(e.currentTarget.value);formChanged()}}/>
                <MultiSelect label={tr('Входящие подключения','Inbounds')} data={rows.map(r=>({value:safeLabel(r.uuid),label:safeLabel(r.tag)}))} value={inbounds} disabled={busy} onChange={v=>{setInbounds(v);formChanged()}}/>
                <Alert color="blue">{tr('Правила, блокировки и явные маршруты существующего профиля остаются приоритетными. Автоматически изменяется только отдельное правило WARP перед общим DIRECT.','Existing explicit rules and blocks retain priority. Only a separate WARP rule is added before a final DIRECT fallback.')}</Alert>
            </>}
            <Button disabled={!valid||busy|| ((op==='route-add'||op==='route-update')&&(!domainList.valid||!inbounds.length))} onClick={()=>void withLock(preview)}>{tr('Проверить и показать план','Preview and validate plan')}</Button>
        </>}
        {plan&&<Alert color="yellow" title={tr('План изменений · 5 минут','Change plan · 5 minutes')}>
            <Stack gap="xs">
                <Text size="sm">{safeLabel(plan.node)} · {safeLabel(plan.profile)} · {labels[op]}</Text>
                <Text size="sm">{tr('Перед применением создаётся проверенный бэкап панели; состояние проверяется повторно. При изменении профиля Xray может переподключить клиентов этой ноды.','A verified panel backup is made and state is rechecked. Editing the Xray profile may reconnect clients of this node.')}</Text>
                {(op==='route-add'||op==='route-update')&&<Text size="sm">{domainList.domains.join(', ')} · {inbounds.length} {tr('входящих','inbounds')}</Text>}
                <Checkbox checked={confirmed} disabled={busy} label={tr('Подтверждаю изменения только выбранной ноды','Confirm changes to selected node only')} onChange={e=>setConfirmed(e.currentTarget.checked)}/>
                <Button color="orange" disabled={busy||!confirmed} onClick={()=>void withLock(apply)}>{tr('Применить','Apply')}</Button>
            </Stack>
        </Alert>}
        {result&&<Alert color={result.status==='ok'?'teal':'orange'}>{result.status==='ok'?tr('Изменения подтверждены','Changes verified'):tr('Не подтверждено; проверьте состояние/откат','Not confirmed; check status/recovery')} {safeLabel(result.rollback)} {safeLabel(result.backupId)}</Alert>}
    </Stack>
}
