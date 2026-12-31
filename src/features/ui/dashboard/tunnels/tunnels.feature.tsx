import { Alert, Badge, Button, Card, SegmentedControl, Checkbox, Group, Loader, Modal, MultiSelect, NumberInput, Select, Stack, Text, TextInput, Title } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { executeMaintenance } from '@pages/dashboard/maintenance/maintenance.api'
import { asRecord, asRows, isJobId, parseCapabilities, resolveQueuedResult, safeLabel, type Action, type Data } from '@pages/dashboard/maintenance/maintenance.model'
import { QueryKeys } from '@shared/api/hooks'
import { SshEnrollmentFeature } from '../nodes/ssh-enrollment/ssh-enrollment.feature'
import { blankCascade, cascadeJumpReady, cascadePayload, cascadePending, cascadeRemoveReady, cascadeStatus, catalogOptions, jumpSelectOptions, managementDiagnostics, managementFirewallReady, managementLifecycleCheck, managementLifecycleReady, effectiveReserveMode, managementModeReady, managementModeState, parseJumpPlan, parsePreflightHops, parseRemovePlan, parseRemoveResult, planValid, tunnelReady, type CascadeForm, type CascadeJumpPlan, type CascadeRemovePlan, type CascadeRemoveResult, type PreflightHop, type TunnelType } from './tunnels.model'

const wait=(signal?:AbortSignal)=>new Promise<void>((resolve,reject)=>{
    if(signal?.aborted){reject(signal.reason);return}
    const stop=()=>{clearTimeout(timer);signal?.removeEventListener('abort',stop);reject(signal?.reason)}
    const timer=setTimeout(()=>{signal?.removeEventListener('abort',stop);resolve()},1000)
    signal?.addEventListener('abort',stop,{once:true})
})
async function run(action:Action,payload:Data={},confirmed=false,signal?:AbortSignal){
    return asRecord(await resolveQueuedResult(await executeMaintenance(action,payload,confirmed,signal),
        (id,s)=>executeMaintenance('job.status',{id},false,s),wait,signal,900))
}
const operation=(type:TunnelType, suffix:'catalog'|'plan'|'apply'|'status'|'disable'|'recover'|'remove.plan'|'remove.apply') => `tunnels.${type}.${suffix}` as Action


function ReserveModePanel({node,tr}:{node:string;tr:(r:string,e:string)=>string}){
    const [state,setState]=useState<ReturnType<typeof managementModeState>|null>(null)
    const [busy,setBusy]=useState(false);const [error,setError]=useState('')
    const load=async()=>{const r=await run('tunnels.management.mode.get');if(r.status==='ok')setState(managementModeState(r));else setError(safeLabel(r.message)||tr('Не удалось получить режим.','Could not load mode.'))}
    useEffect(()=>{void load().catch(()=>setError(tr('Не удалось получить режим.','Could not load mode.')))
        // eslint-disable-next-line react-hooks/exhaustive-deps
    },[])
    const save=async(payload:Data)=>{if(busy)return;setBusy(true);setError('');try{const r=await run('tunnels.management.mode.set',payload,true);if(r.status==='ok')await load();else setError(safeLabel(r.message)||tr('Режим не сохранён.','Mode not saved.'))}catch{setError(tr('Результат неизвестен. Обновите режим.','Result unknown. Reload mode.'))}finally{setBusy(false)}}
    const eff=state&&node?effectiveReserveMode(state,node):null
    const last=state&&node?state.lastAuto[node.toLowerCase()]??null:null
    const statusText=(v:string)=>v==='enabled'?tr('включён автоматически','enabled automatically'):v==='already_enabled'?tr('уже был включён','was already enabled'):v==='intervention_required'?tr('требуется вмешательство','intervention required'):tr('ошибка автовключения','auto-enable failed')
    const statusColor=(v:string)=>v==='enabled'||v==='already_enabled'?'green':v==='intervention_required'?'orange':'red'
    const triggerText=(v:string)=>v==='ssh_enrollment'?tr('подключение SSH','SSH enrollment'):v==='node_install'?tr('установка ноды','node install'):v
    const fmt=(v:string)=>{const d=new Date(v);return Number.isNaN(d.getTime())?v:d.toLocaleString()}
    return <Card withBorder padding="sm"><Stack gap="xs">
        <Group justify="space-between" wrap="wrap"><Text fw={600} size="sm">{tr('Режим подготовки резервного туннеля','Reserve tunnel preparation mode')}</Text>{state&&<Badge color={state.globalMode==='auto'?'blue':'gray'}>{state.globalMode==='auto'?tr('Авто','Auto'):tr('Ручной','Manual')}</Badge>}</Group>
        <Text size="xs" c="dimmed">{tr('Авто: после успешного подключения SSH или установки ноды панель сама включает резервный туннель для этой ноды и проверяет его (с бэкапом и откатом, как при ручном «Включить»). Если мешают посторонние правила, ничего не меняется и ставится статус «требуется вмешательство». Трафик не переключается, автоматическое переключение на резерв остаётся выключенным. Ручной: как раньше, включение только кнопкой «Включить».','Auto: after successful SSH enrollment or node install the panel enables and checks the reserve tunnel for that node (with backup and rollback, same as manual Enable). Conflicting foreign rules are not forced; status becomes "intervention required". Traffic is not switched and automatic failover stays off. Manual: previous behavior.')}</Text>
        {error&&<Alert color="red">{error}</Alert>}
        {state&&<Group gap="sm" wrap="wrap"><Text size="sm">{tr('Для всех нод:','All nodes:')}</Text><SegmentedControl size="xs" disabled={busy} value={state.globalMode} onChange={v=>void save({mode:v==='auto'?'auto':'manual'})} data={[{value:'manual',label:tr('Ручной','Manual')},{value:'auto',label:tr('Авто','Auto')}]}/></Group>}
        {state&&node&&eff&&<Group gap="sm" wrap="wrap"><Text size="sm">{tr('Для выбранной ноды:','Selected node:')}</Text><SegmentedControl size="xs" disabled={busy} value={eff.override} onChange={v=>void save({nodeUuid:node,mode:v==='auto'?'auto':v==='manual'?'manual':'inherit'})} data={[{value:'inherit',label:tr('Как для всех','Same as global')},{value:'manual',label:tr('Ручной','Manual')},{value:'auto',label:tr('Авто','Auto')}]}/><Badge variant="light" color={eff.mode==='auto'?'blue':'gray'}>{tr('Действует: ','Effective: ')}{eff.mode==='auto'?tr('Авто','Auto'):tr('Ручной','Manual')}</Badge></Group>}
        {state&&node&&<Stack gap={4}>
            <Text size="sm" fw={500}>{tr('Последняя автопопытка для ноды','Last auto attempt for this node')}</Text>
            {last?<><Group gap="xs" wrap="wrap"><Badge color={statusColor(last.status)}>{statusText(last.status)}</Badge><Text size="xs" c="dimmed">{fmt(last.at)} · {triggerText(last.trigger)}</Text>{last.operationId&&<Text size="xs" c="dimmed">{tr('операция','operation')} {last.operationId.slice(0,12)}…</Text>}</Group>{last.reasons.length>0&&<Alert color={last.status==='intervention_required'?'orange':'red'}><Stack gap={2}>{last.reasons.map((m,i)=><Text key={i} size="xs">{m}</Text>)}</Stack></Alert>}</>:<Text size="xs" c="dimmed">{tr('Автопопыток ещё не было.','No auto attempts yet.')}</Text>}
        </Stack>}
    </Stack></Card>
}


export function TunnelsFeature(){
    const {i18n}=useTranslation();const ru=i18n.language.startsWith('ru');const tr=(r:string,e:string)=>ru?r:e
    const [opened,setOpened]=useState<TunnelType|null>(null)
    return <Stack gap="sm">
        <Title order={4}>{tr('Туннели и каскады','Tunnels and cascades')}</Title>
        <Card withBorder padding="sm"><Stack gap="xs">
            <Group justify="space-between" wrap="wrap"><Text fw={600}>{tr('Резерв управления нодой (Reverse SSH)','Node management fallback (Reverse SSH)')}</Text><Button variant="light" onClick={()=>setOpened('management')}>{tr('Настроить','Configure')}</Button></Group>
            <Text size="sm" c="dimmed">{tr('Прямой доступ к ноде предпочтителен. Резервный туннель используется только для управления, не меняет трафик клиентов.','Direct management is preferred; fallback serves node management only, not client traffic.')}</Text>
        </Stack></Card>
        <Card withBorder padding="sm"><Stack gap="xs">
            <Group justify="space-between" wrap="wrap"><Text fw={600}>{tr('Прямой каскад (VLESS REALITY)','Direct cascade (VLESS REALITY)')}</Text><Button variant="light" onClick={()=>setOpened('direct')}>{tr('Создать каскад','Create cascade')}</Button></Group>
            <Text size="sm" c="dimmed">{tr('Клиент → входная нода → выходная нода → Интернет. Прямое соединение между нодами, без SSH-туннеля и без раздельной RU-маршрутизации.','Client → entry → exit → Internet. Direct inter-node connection, no reverse SSH tunnel or split routing.')}</Text>
        </Stack></Card>
        <Card withBorder padding="sm"><Stack gap="xs">
            <Group justify="space-between" wrap="wrap"><Text fw={600}>{tr('Каскад через обратный SSH','Reverse SSH cascade')}</Text><Button variant="light" onClick={()=>setOpened('cascade')}>{tr('Создать каскад','Create cascade')}</Button></Group>
            <Text size="sm" c="dimmed">{tr('Выходная нода сама подключается к входной. Новый маршрут и подписка создаются отдельно от работающих каскадов.','Exit node initiates a connection to entry. New routes and subscriptions remain separate from existing cascades.')}</Text>
        </Stack></Card>
        {opened&&<TunnelWizard key={opened} type={opened} onClose={()=>setOpened(null)}/>}
    </Stack>
}

function TunnelWizard({type,onClose}:{type:TunnelType;onClose:()=>void}){
    const {i18n}=useTranslation();const ru=i18n.language.startsWith('ru');const tr=(r:string,e:string)=>ru?r:e
    const mobile=useMediaQuery('(max-width: 640px)');const query=useQueryClient()
    const [catalog,setCatalog]=useState<Data|null>(null);const [available,setAvailable]=useState(false);const [fwAvailable,setFwAvailable]=useState(false);const [fwPlan,setFwPlan]=useState<Data|null>(null);const [fwConfirmed,setFwConfirmed]=useState(false);const [fwResult,setFwResult]=useState<Data|null>(null);const [lifeAvailable,setLifeAvailable]=useState(false);const [modeAvailable,setModeAvailable]=useState(false);const [lifeCheck,setLifeCheck]=useState<Data|null>(null);const [lifePlan,setLifePlan]=useState<Data|null>(null);const [lifeConfirmed,setLifeConfirmed]=useState(false);const [lifeResult,setLifeResult]=useState<Data|null>(null)
    const [node,setNode]=useState('');const [form,setForm]=useState<CascadeForm>(()=>({...blankCascade,mode:type==='direct'?'direct':'reverse'}))
    const [plan,setPlan]=useState<Data|null>(null);const [result,setResult]=useState<Data|null>(null);const [removeAvailable,setRemoveAvailable]=useState(false);const [jumpAvailable,setJumpAvailable]=useState(false);const [removePlan,setRemovePlan]=useState<CascadeRemovePlan|null>(null);const [removeConfirmed,setRemoveConfirmed]=useState(false);const [removeResult,setRemoveResult]=useState<CascadeRemoveResult|null>(null)
    const [preflightHops,setPreflightHops]=useState<PreflightHop[]>([])
    const [jumpOp,setJumpOp]=useState<Data|null>(null)
    const [jumpTarget,setJumpTarget]=useState<string|null>(null)
    const [jumpPlan,setJumpPlan]=useState<CascadeJumpPlan|null>(null)
    const [jumpConfirmed,setJumpConfirmed]=useState(false)
    const [jumpResult,setJumpResult]=useState<Data|null>(null)
    const [status,setStatus]=useState<Data|null>(null);const [busy,setBusy]=useState(true)
    const [mutating,setMutating]=useState(false);const [error,setError]=useState('');const [confirmed,setConfirmed]=useState(false)
    const [uncertain,setUncertain]=useState(false);const lock=useRef(false);const controller=useRef<AbortController|null>(null)
    const clear=()=>{setPlan(null);setResult(null);setStatus(null);setConfirmed(false);setFwPlan(null);setFwConfirmed(false);setFwResult(null);setLifeCheck(null);setLifePlan(null);setLifeConfirmed(false);setLifeResult(null);setRemovePlan(null);setRemoveConfirmed(false);setRemoveResult(null);setError('')}
    const update=(patch:Partial<CascadeForm>)=>{setForm(f=>({...f,...patch}));clear()}
    async function refresh(signal?:AbortSignal){
        const caps=parseCapabilities(await run('capabilities',{},false,signal));const supported=tunnelReady(caps,type)
        setAvailable(supported);setFwAvailable(type==='management'&&managementFirewallReady(caps));setLifeAvailable(type==='management'&&managementLifecycleReady(caps));setModeAvailable(type==='management'&&managementModeReady(caps));setRemoveAvailable(type!=='management'&&cascadeRemoveReady(caps,type));setJumpAvailable(type==='cascade'&&cascadeJumpReady(caps))
        if(!supported){setCatalog(null);return}
        const r=await run(operation(type,'catalog'),{},false,signal)
        if(r.status!=='ok'){setCatalog(null);setError(safeLabel(r.message)||tr('Каталог недоступен.','Catalog unavailable.'));return}
        setCatalog(r);setPlan(null);setConfirmed(false)
    }
    useEffect(()=>{
        const abort=new AbortController();controller.current=abort
        void refresh(abort.signal).catch(()=>{if(!abort.signal.aborted)setError(tr('Не удалось загрузить возможности сервера.','Could not load server capabilities.'))}).finally(()=>{if(!abort.signal.aborted)setBusy(false)})
        return()=>abort.abort()
        // Refresh on opening; choices remain independent of polling the node list.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    },[])
    async function locked(fn:()=>Promise<void>,mutation=false){
        if(lock.current)return
        lock.current=true;setBusy(true);setError('');setMutating(mutation)
        try{await fn()}catch{if(mutation)setUncertain(true);setError(mutation?tr('Результат неизвестен. Не повторяйте применение до проверки статуса.','Result unknown. Check status before repeating.'):tr('Не удалось получить подтверждение от сервера.','Server did not confirm the response.'))}
        finally{lock.current=false;setBusy(false);setMutating(false)}
    }
    const cascade=type!=='management'
    const direct=type==='direct'
    const pending=cascade?cascadePending(catalog?.pendingOperations):asRows(catalog?.pendingOperations)
    const check=cascadeStatus(status)
    const mgmtDiag=type==='management'&&status&&status.nodeUuid===node?managementDiagnostics(status):null
    const mgmtLife=type==='management'&&lifeCheck&&lifeCheck.nodeUuid===node?managementLifecycleCheck(lifeCheck):null
    const managed=asRows(catalog?.managedCascades)
    const nodes=asRows(catalog?.nodes)
    const options=catalogOptions(nodes)
    const selected=nodes.find(n=>n.uuid===node)
    const entry=nodes.find(n=>n.uuid===form.entryUuid)
    const exit=nodes.find(n=>n.uuid===form.exitUuid)
    const payload=cascade&&catalog?cascadePayload(form,catalog):type==='management'&&selected&&selected.eligible!==false?{nodeUuid:node}:null
    const blocked=busy||uncertain||pending.length>0
    const title=type==='management'?tr('Резерв управления нодой','Node management fallback'):direct?tr('Прямой каскад · VLESS REALITY','Direct cascade · VLESS REALITY'):tr('Каскад через обратный SSH','Reverse SSH cascade')
    const managementStates: Record<string,string>={
        direct_active:tr('Прямое соединение работает','Direct connection works'),
        reverse_active:tr('Работает резерв','Fallback active'),
        switched_reverse:tr('Переключено на резерв','Switched to fallback'),
        switched_direct:tr('Возврат к прямому соединению','Returned to direct'),
        waiting_for_failures:tr('Проверяются повторные сбои','Checking repeated failures'),
        waiting_for_verified_reserve:tr('Проверяется резервный туннель','Verifying fallback'),
        direct_probe_blocked:tr('Ошибка проверки прямого доступа','Direct probe blocked'),
        manual_proxy_preserved:tr('Ручной прокси сохранён','Manual proxy preserved'),
        direct_unverified_keep_reserve:tr('Прямое соединение не подтверждено; резерв сохранён','Direct connection unverified; fallback retained'),
        node_changed_or_disabled:tr('Нода изменена или отключена','Node changed or disabled'),
        mutation_outcome_unknown:tr('Результат изменения неизвестен','Mutation outcome unknown'),
        mutation_not_confirmed:tr('Изменение не подтверждено','Mutation not confirmed'),
        panel_snapshot_unavailable:tr('Не удалось проверить состояние панели','Panel state unavailable'),
        reconciled:tr('Состояние восстановлено','State reconciled'),
        sample_throttled:tr('Ожидание следующей проверки','Waiting for next check'),
        disabled:tr('Резерв отключён','Fallback disabled')
    }
    const displayState=(value:unknown)=>managementStates[safeLabel(value)]||safeLabel(value)||'—'
    async function preview(){
        if(!payload||blocked)return
        setPlan(null);setConfirmed(false);setResult(null);setPreflightHops([])
        const r=await run(operation(type,'plan'),payload)
        setPreflightHops(parsePreflightHops(r.preflight))
        if(planValid(r,type))setPlan(r)
        else setError(safeLabel(r.message)||safeLabel(r.reason)||tr('Предварительная проверка не пройдена. Изменений нет.','Preflight failed. No changes were made.'))
    }
    const hopLabel=(k:PreflightHop['key'])=>k==='directExitToEntry'?tr('Прямой выход → вход','Direct exit → entry'):k==='panelToJump'?tr('Панель → промежуточный','Panel → jump'):k==='exitToJump'?tr('Выход → промежуточный','Exit → jump'):k==='jumpToEntry'?tr('Промежуточный → вход','Jump → entry'):tr('SSH handshake exit → jump → entry','SSH handshake exit → jump → entry')
    async function apply(){
        if(!confirmed||!planValid(plan,type))return
        const planId=plan?.planId;setPlan(null);setConfirmed(false)
        const r=await run(operation(type,'apply'),{planId},true);setResult(r)
        if(r.status!=='ok')setError(safeLabel(r.message)||safeLabel(r.reason)||tr('Применение не подтверждено. Проверьте состояние и восстановление.','Apply not confirmed. Review state and recovery.'))
        await Promise.all([query.invalidateQueries({queryKey:QueryKeys.nodes._def}),query.invalidateQueries({queryKey:QueryKeys.hosts._def}),query.invalidateQueries({queryKey:QueryKeys.configProfiles._def}),query.invalidateQueries({queryKey:QueryKeys.internalSquads._def})])
        await refresh()
    }
    const close=()=>{if(!mutating){controller.current?.abort();onClose()}}
    return <Modal opened onClose={close} title={title} fullScreen={mobile} size="lg" closeOnEscape={!mutating} closeOnClickOutside={!mutating} withCloseButton={!mutating}>
        <Stack gap="sm">
            {busy&&<Group><Loader size="sm"/><Text size="sm">{tr('Проверка…','Checking…')}</Text></Group>}
            {error&&<Alert color="red">{error}</Alert>}
            {!busy&&!available&&<Alert color="yellow">{tr('На установленной версии панели этот сервис ещё не доступен. Настройки не изменялись.','This service is not available on the installed panel version. No settings have changed.')}</Alert>}
            {available&&catalog&&<>
                <Alert color="blue">{type==='management'?tr('Не изменяет адреса хостов клиентов. Если нода не может установить исходящее SSH-соединение и недоступна с панели, потребуется однократное подключение к её терминалу.','Client host addresses remain unchanged. A one-time node terminal connection is needed if the node cannot establish outgoing SSH and is unreachable from the panel.'):tr('Новый маршрут добавляется только после проверки соединения. Существующие каскады остаются без изменений.','New route is published only after connectivity verification; existing cascades are unchanged.')}</Alert>
                {pending.length>0&&<Alert color="orange"><Stack gap="xs"><Text>{tr('Есть незавершённая операция. Сначала проверьте состояние.','There is an unfinished operation. Review its state first.')}</Text>{cascade&&pending.map(p=>isJobId(p.operationId)&&<Button key={p.operationId} disabled={busy||uncertain} color="orange" variant="light" onClick={()=>void locked(async()=>{setResult(await run(operation(type,'recover'),{operationId:p.operationId},true));await refresh()},true)}>{tr('Восстановить операцию','Recover operation')} {p.operationId.slice(0,8)}</Button>)}</Stack></Alert>}
                {cascade&&managed.length>0&&<Card withBorder padding="sm"><Stack gap="xs"><Text fw={600}>{tr('Настроенные каскады','Managed cascades')}</Text>{managed.map(c=>isJobId(c.operationId)&&<Group key={c.operationId} justify="space-between" wrap="wrap"><Group gap="xs"><Text size="sm">{safeLabel(c.remark)||c.operationId.slice(0,8)}</Text>{!direct&&safeLabel(c.jumpName)&&<Badge size="xs" color="blue" variant="light">{tr('через: ','via: ')}{safeLabel(c.jumpName)}</Badge>}{c.status==='remove_intervention_required'&&<Badge size="xs" color="orange">{tr('Требуется вмешательство','Intervention required')}</Badge>}</Group><Group gap="xs"><Button size="xs" variant="light" disabled={busy} onClick={()=>void locked(async()=>{const r=await run(operation(type,'status'),{operationId:c.operationId});setStatus(r)})}>{tr('Статус','Status')}</Button>{jumpAvailable&&<Button size="xs" variant="light" color="indigo" disabled={busy||uncertain} onClick={()=>{setJumpOp(c);setJumpTarget(typeof c.jumpUuid==='string'?c.jumpUuid:null);setJumpPlan(null);setJumpConfirmed(false);setJumpResult(null)}}>{tr('Сменить промежуточный узел','Change jump node')}</Button>}{jumpAvailable&&typeof c.jumpUuid==='string'&&c.jumpUuid.length>0&&<Button size="xs" variant="light" color="orange" disabled={busy||uncertain} onClick={()=>void locked(async()=>{setJumpOp(c);setJumpTarget(null);setJumpPlan(null);setJumpConfirmed(false);setJumpResult(null);const r=await run('tunnels.cascade.jump.plan',{operationId:c.operationId,jumpUuid:null});setPreflightHops(parsePreflightHops(r.preflight));const parsed=parseJumpPlan(r);if(parsed)setJumpPlan(parsed);else setError(safeLabel(r.message)||tr('Нельзя убрать промежуточный узел.','Cannot remove jump node.'))})}>{tr('Убрать промежуточный узел','Remove jump node')}</Button>}{removeAvailable&&<Button size="xs" color="red" variant="light" disabled={busy||uncertain} onClick={()=>void locked(async()=>{setRemovePlan(null);setRemoveConfirmed(false);setRemoveResult(null);const r=await run(operation(type,'remove.plan'),{operationId:c.operationId});const parsed=parseRemovePlan(r);if(parsed)setRemovePlan(parsed);else setError(safeLabel(r.message)||tr('Не удалось подготовить план удаления.','Could not prepare removal plan.'))})}>{tr('Удалить каскад','Remove cascade')}</Button>}</Group></Group>)}</Stack></Card>}
                {jumpAvailable&&jumpOp&&isJobId(jumpOp.operationId)&&!jumpPlan&&<Card withBorder padding="sm"><Stack gap="xs">
                    <Text fw={600} size="sm">{tr('Сменить промежуточный узел для: ','Change jump node for: ')}{safeLabel(jumpOp.remark)||String(jumpOp.operationId).slice(0,8)}</Text>
                    <Select searchable label={tr('Новый промежуточный узел','New jump node')} value={jumpTarget} data={jumpSelectOptions(catalog,String(jumpOp.entryUuid||''),String(jumpOp.exitUuid||''))} disabled={busy} onChange={v=>setJumpTarget(v)}/>
                    <Group gap="xs"><Button size="xs" disabled={busy||!jumpTarget} onClick={()=>void locked(async()=>{const r=await run('tunnels.cascade.jump.plan',{operationId:jumpOp.operationId,jumpUuid:jumpTarget});setPreflightHops(parsePreflightHops(r.preflight));const parsed=parseJumpPlan(r);if(parsed)setJumpPlan(parsed);else setError(safeLabel(r.message)||tr('Проверка промежуточного узла не пройдена.','Jump node preflight failed.'))})}>{tr('Проверить и подготовить','Preview and prepare')}</Button><Button size="xs" variant="default" disabled={busy} onClick={()=>{setJumpOp(null);setJumpTarget(null)}}>{tr('Отмена','Cancel')}</Button></Group>
                </Stack></Card>}
                {jumpAvailable&&jumpPlan&&<Alert color="indigo" title={jumpPlan.newJump?tr('Подтверждение смены промежуточного узла','Confirm jump node switch'):tr('Подтверждение удаления промежуточного узла','Confirm jump node removal')}><Stack gap="xs">
                    <Text size="sm" fw={500}>{(jumpPlan.remark||jumpPlan.operationId.slice(0,8))+(jumpPlan.newJump?' → '+tr('через: ','via: ')+jumpPlan.newJump.name:' → '+tr('напрямую','direct'))}</Text>
                    {jumpPlan.steps.map((step,i)=><Text key={i} size="xs">• {step}</Text>)}
                    {jumpPlan.preflight.length>0&&<Group gap="xs" wrap="wrap">{jumpPlan.preflight.map(h=><Badge key={h.key} size="xs" color={h.ok?'teal':h.key==='directExitToEntry'?'yellow':'red'}>{hopLabel(h.key)}: {h.ok?'OK':'FAIL'}</Badge>)}</Group>}
                    <Checkbox disabled={busy} checked={jumpConfirmed} onChange={v=>setJumpConfirmed(v.currentTarget.checked)} label={tr('Подтверждаю бэкап БД, переключение маршрута каскада и проверку туннеля','Confirm DB backup, cascade route switch and tunnel verification')}/>
                    <Group gap="xs"><Button size="xs" color="indigo" disabled={busy||!jumpConfirmed} onClick={()=>void locked(async()=>{const pid=jumpPlan.planId;setJumpPlan(null);setJumpConfirmed(false);const r=await run('tunnels.cascade.jump.apply',{planId:pid},true);setJumpResult(r);setJumpOp(null);if(r.status!=='ok')setError(safeLabel(r.message)||tr('Смена промежуточного узла завершилась с предупреждением.','Jump node change finished with warning.'));await Promise.all([query.invalidateQueries({queryKey:QueryKeys.nodes._def}),query.invalidateQueries({queryKey:QueryKeys.hosts._def})]);await refresh()},true)}>{tr('Применить','Apply')}</Button><Button size="xs" variant="default" disabled={busy} onClick={()=>{setJumpPlan(null);setJumpConfirmed(false)}}>{tr('Отмена','Cancel')}</Button></Group>
                </Stack></Alert>}
                {jumpAvailable&&jumpResult&&<Alert color={jumpResult.status==='ok'?'teal':'orange'}><Text size="sm">{jumpResult.status==='ok'?tr('Промежуточный узел обновлён, туннель и заметка хоста проверены.','Jump node updated, tunnel and host note verified.'):safeLabel(jumpResult.message)||tr('Требуется внимание после смены промежуточного узла.','Attention required after jump node change.')}</Text></Alert>}
                {cascade&&removePlan&&<Alert color={removePlan.interventionCount>0?'orange':'red'} title={tr('Подтверждение удаления каскада','Confirm cascade removal')}><Stack gap="xs">
                    <Text size="sm" fw={500}>{removePlan.remark||removePlan.operationId.slice(0,8)}</Text>
                    <Text size="xs">{removePlan.message}</Text>
                    <Stack gap={4}>{removePlan.items.map((item,i)=><Group key={i} justify="space-between" wrap="wrap"><Text size="xs">{item.label}{item.reason?' — '+item.reason:''}</Text><Badge size="xs" color={item.state==='intervention_required'?'orange':item.state==='already_removed'?'gray':'red'}>{item.state==='intervention_required'?tr('Требуется вмешательство','Intervention required'):item.state==='already_removed'?tr('Уже удалён','Already removed'):tr('Будет удалён','Will remove')}</Badge></Group>)}</Stack>
                    <Checkbox disabled={busy} checked={removeConfirmed} onChange={v=>setRemoveConfirmed(v.currentTarget.checked)} label={tr('Подтверждаю бэкап БД и удаление перечисленных объектов каскада (ручные туннели и чужие правки не затрагиваются)','Confirm DB backup and removal of listed cascade objects (manual tunnels and unrelated edits are preserved)')}/>
                    <Group gap="xs"><Button size="xs" color="red" disabled={busy||!removeConfirmed} onClick={()=>void locked(async()=>{const pid=removePlan.planId;setRemovePlan(null);setRemoveConfirmed(false);const r=await run(operation(type,'remove.apply'),{planId:pid},true);const parsed=parseRemoveResult(r);if(parsed)setRemoveResult(parsed);if(r.status!=='ok'&&!(parsed&&r.status==='intervention_required'))setError(safeLabel(r.message)||tr('Удаление завершено не полностью.','Removal did not complete cleanly.'));await Promise.all([query.invalidateQueries({queryKey:QueryKeys.nodes._def}),query.invalidateQueries({queryKey:QueryKeys.hosts._def}),query.invalidateQueries({queryKey:QueryKeys.configProfiles._def}),query.invalidateQueries({queryKey:QueryKeys.internalSquads._def})]);await refresh()},true)}>{tr('Подтвердить удаление','Confirm removal')}</Button><Button size="xs" variant="default" disabled={busy} onClick={()=>{setRemovePlan(null);setRemoveConfirmed(false)}}>{tr('Отмена','Cancel')}</Button></Group>
                </Stack></Alert>}
                {cascade&&removeResult&&<Alert color={removeResult.status==='ok'?'teal':'orange'} title={removeResult.status==='ok'?tr('Каскад удалён','Cascade removed'):tr('Требуется вмешательство','Intervention required')}><Stack gap="xs">
                    {removeResult.message&&<Text size="sm">{removeResult.message}</Text>}
                    <Group gap="xs" wrap="wrap">
                        <Badge color={removeResult.verification.panelClean?'teal':'orange'}>{removeResult.verification.panelClean?tr('Панель очищена','Panel clean'):tr('Остались объекты в панели','Panel leftovers')}</Badge>
                        <Badge color={removeResult.verification.firewallMarkersGone?'teal':'orange'}>{removeResult.verification.firewallMarkersGone?tr('Firewall очищен','Firewall clean'):tr('Остались правила firewall','Firewall leftovers')}</Badge>
                        {!direct&&<Badge color={removeResult.verification.unitsGone?'teal':'orange'}>{removeResult.verification.unitsGone?tr('Юниты удалены','Units removed'):tr('Остались юниты','Units remain')}</Badge>}
                        <Badge color={removeResult.verification.portsClosed?'teal':'orange'}>{removeResult.verification.portsClosed?tr('Порты закрыты','Ports closed'):tr('Порты ещё заняты','Ports still open')}</Badge>
                        {removeResult.archived&&<Badge color="blue">{tr('Журнал в архиве','Journal archived')}</Badge>}
                    </Group>
                    <Stack gap={4}>{removeResult.items.map((item,i)=><Group key={i} justify="space-between" wrap="wrap"><Text size="xs">{item.label}{item.reason?' — '+item.reason:''}</Text><Badge size="xs" color={item.status==='removed'?'teal':item.status==='already_removed'?'gray':'orange'}>{item.status==='removed'?tr('Удалён','Removed'):item.status==='already_removed'?tr('Уже удалён','Already removed'):tr('Требуется вмешательство','Intervention required')}</Badge></Group>)}</Stack>
                </Stack></Alert>}
                {uncertain&&<Alert color="orange">{tr('Не запускайте ещё одну операцию. Сначала проверьте журнал и состояние сервера.','Do not submit another operation before reviewing server state and the operation journal.')}</Alert>}
                {type==='management'?<>
                    <Select label={tr('Нода','Node')} value={node||null} data={options} disabled={blocked} searchable onChange={v=>{setNode(v||'');clear()}}/>
                    {selected?.eligible===false&&<Alert color="yellow">{safeLabel(selected.reason)||tr('Нода пока не готова к настройке резерва','Node is not yet eligible for fallback')}</Alert>}
                    <Alert color="yellow">{tr('Автоматический failover и горячий writer-fence отключены (assertRuntimeWriterFenceQualified = false). Доступны только диагностика, правка фаервола 2222 с бэкапом и ручное переключение с подтверждением оператора.','Automatic failover and hot writer-fence are disabled (assertRuntimeWriterFenceQualified = false). Only read-only diagnostics, port 2222 firewall reconciliation with backup, and operator-confirmed manual switching are available.')}</Alert>
                    {selected&&<><SshEnrollmentFeature nodeUuid={node} nodeName={safeLabel(selected.name)}/><Group wrap="wrap">
                        <Button disabled={busy} variant="light" onClick={()=>void locked(async()=>{const r=await run(operation(type,'status'),{nodeUuid:node});setStatus(r)})}>{tr('Диагностика резервного пути','Diagnose reserve path')}</Button>
                        {fwAvailable&&<Button disabled={busy} variant="light" color="teal" onClick={()=>void locked(async()=>{setFwPlan(null);setFwConfirmed(false);const r=await run('tunnels.management.firewall.plan',{nodeUuid:node});if(r.status==='ok')setFwPlan(r);else setError(safeLabel(r.message)||safeLabel(r.reason)||tr('Не удалось составить план фаервола.','Failed to plan firewall reconciliation.'))})}>{tr('Проверить фаервол 2222','Check port 2222 firewall')}</Button>}
                        {(status?.enabled===true||status?.routeState==='reverse_active')&&status.nodeUuid===node&&<Button color="orange" variant="light" disabled={busy||uncertain} onClick={()=>modals.openConfirmModal({title:tr('Вернуть прямое управление нодой?','Return node to direct management?'),children:<Text size="sm">{tr('Если прямое управление недоступно, рабочий резервный туннель будет сохранён.','If direct management is unreachable, the working reserve tunnel will be retained.')}</Text>,labels:{confirm:tr('Вернуть прямое управление','Return to direct'),cancel:tr('Отмена','Cancel')},onConfirm:()=>void locked(async()=>{const r=await run(operation(type,'disable'),{nodeUuid:node},true);setResult(r);setStatus(await run(operation(type,'status'),{nodeUuid:node}));await refresh()},true)})}>{tr('Вернуть прямое управление','Return to direct')}</Button>}
                    </Group>
                    {mgmtDiag&&<Card withBorder padding="sm"><Stack gap="xs">
                        <Group justify="space-between" wrap="wrap"><Text fw={600} size="sm">{tr('Диагностика резервного SSH-пути','Reserve SSH path diagnostics')}</Text><Badge color={mgmtDiag.readyForManualSwitch?'green':'orange'}>{displayState(mgmtDiag.routeState)}</Badge></Group>
                        <Group gap="xs" wrap="wrap">
                            <Badge color={mgmtDiag.sshReachable?'green':'red'}>SSH: {mgmtDiag.sshReachable?'OK':'FAIL'}</Badge>
                            <Badge color={mgmtDiag.allowTcpForwarding?'green':'red'}>AllowTcpForwarding: {mgmtDiag.allowTcpForwardingValue||'?'}</Badge>
                            <Badge color={mgmtDiag.loopbackDirectTcpip?'green':'red'}>Loopback 127.0.0.1:2222: {mgmtDiag.loopbackDirectTcpip?'OK':'BLOCKED'}</Badge>
                            <Badge color={mgmtDiag.tlsFingerprintMatch?'green':'red'}>{tr('TLS-отпечаток','TLS fingerprint')}: {mgmtDiag.tlsFingerprintMatch?'MATCH':'MISMATCH'}</Badge>
                            <Badge color={mgmtDiag.mtlsRejectsUnauthenticated?'green':'red'}>{tr('mTLS без сертификата','mTLS unauth')}: {mgmtDiag.mtlsRejectsUnauthenticated?'REJECTED':'OPEN'}</Badge>
                        </Group>
                        {mgmtDiag.firewallAudit&&<Text size="xs" c="dimmed">{tr('Фаервол 2222','Firewall 2222')}: loopback={mgmtDiag.firewallAudit.loopbackAllowed?'OK':'BLOCKED'}, panelIP={mgmtDiag.firewallAudit.currentPanelAllowed?'OK':'MISSING'}{mgmtDiag.firewallAudit.stalePanelIps.length>0 ? ', ' + tr('устаревшие IP','stale IPs') + ': ' + mgmtDiag.firewallAudit.stalePanelIps.join(', ') : ''}</Text>}
                        {mgmtDiag.reasons.length>0&&<Alert color="yellow"><Stack gap={4}>{mgmtDiag.reasons.map((msg,idx)=><Text key={idx} size="xs">{msg}</Text>)}</Stack></Alert>}
                    </Stack></Card>}
                    {fwPlan&&isJobId(fwPlan.planId)&&<Card withBorder padding="sm"><Stack gap="xs">
                        <Text fw={600} size="sm">{tr('План согласования фаервола 2222 (dry-run)','Port 2222 firewall reconciliation plan (dry-run)')}</Text>
                        {Array.isArray(fwPlan.plannedActions)&&fwPlan.plannedActions.length>0?(fwPlan.plannedActions as string[]).map((a,i)=><Text key={i} size="xs">• {a}</Text>):<Text size="xs" c="dimmed">{tr('Правила уже актуальны.','Rules are already up to date.')}</Text>}
                        <Checkbox checked={fwConfirmed} disabled={busy} onChange={e=>setFwConfirmed(e.currentTarget.checked)} label={tr('Подтверждаю правку правил фаервола 2222 с автоматическим бэкапом и возможностью отката','I confirm applying port 2222 firewall rules with automatic backup and rollback')}/>
                        <Group><Button disabled={busy||!fwConfirmed} color="teal" onClick={()=>void locked(async()=>{const pid=fwPlan.planId;setFwPlan(null);setFwConfirmed(false);const r=await run('tunnels.management.firewall.apply',{planId:pid},true);setFwResult(r);setStatus(await run(operation(type,'status'),{nodeUuid:node}))},true)}>{tr('Применить правку фаервола','Apply firewall fix')}</Button></Group>
                    </Stack></Card>}
                    {fwResult&&isJobId(fwResult.operationId)&&<Alert color={fwResult.status==='ok'?'green':'red'}><Group justify="space-between" wrap="wrap"><Text size="xs">{tr('Правка фаервола выполнена. Бэкап сохранён.','Firewall updated. Backup saved.')}</Text><Button size="xs" variant="light" color="orange" disabled={busy} onClick={()=>void locked(async()=>{const r=await run('tunnels.management.firewall.rollback',{operationId:fwResult.operationId},true);setFwResult(r);setStatus(await run(operation(type,'status'),{nodeUuid:node}))},true)}>{tr('Откатить фаервол','Rollback firewall')}</Button></Group></Alert>}
                    {modeAvailable&&<ReserveModePanel node={node} tr={tr}/>}
                    {lifeAvailable&&<Card withBorder padding="sm"><Stack gap="xs">
                        <Group justify="space-between" wrap="wrap">
                            <Text fw={600} size="sm">{tr('Автоматизация резервного SSH-туннеля (per-node)','Reserve SSH tunnel automation (per-node)')}</Text>
                            {mgmtLife&&<Badge color={mgmtLife.lifecycleState==='enabled'?'green':mgmtLife.lifecycleState==='disabled'?'gray':mgmtLife.lifecycleState==='partial'?'orange':'blue'}>
                                {mgmtLife.lifecycleState==='enabled'?tr('Включён','Enabled'):mgmtLife.lifecycleState==='disabled'?tr('Отключён','Disabled'):mgmtLife.lifecycleState==='partial'?tr('Частично настроен','Partial'):tr('Не настроен','Not configured')}
                            </Badge>}
                        </Group>
                        <Group gap="xs" wrap="wrap">
                            <Button size="xs" variant="light" disabled={busy} onClick={()=>void locked(async()=>{const r=await run('tunnels.management.check',{nodeUuid:node});if(r.status==='ok')setLifeCheck(r);else setError(safeLabel(r.message)||tr('Проверка не удалась.','Check failed.'))})}>{tr('Проверить','Check')}</Button>
                            <Button size="xs" variant="light" color="green" disabled={busy||uncertain} onClick={()=>void locked(async()=>{setLifePlan(null);setLifeConfirmed(false);const r=await run('tunnels.management.enable.plan',{nodeUuid:node});if(r.status==='ok')setLifePlan(r);else setError(safeLabel(r.message)||tr('Не удалось составить план включения.','Failed to plan enable.'))})}>{tr('Включить','Enable')}</Button>
                            <Button size="xs" variant="light" color="orange" disabled={busy||uncertain} onClick={()=>void locked(async()=>{setLifePlan(null);setLifeConfirmed(false);const r=await run('tunnels.management.disable.plan',{nodeUuid:node});if(r.status==='ok')setLifePlan(r);else setError(safeLabel(r.message)||tr('Не удалось составить план отключения.','Failed to plan disable.'))})}>{tr('Отключить','Disable')}</Button>
                            <Button size="xs" variant="light" color="red" disabled={busy||uncertain} onClick={()=>void locked(async()=>{setLifePlan(null);setLifeConfirmed(false);const r=await run('tunnels.management.delete.plan',{nodeUuid:node});if(r.status==='ok')setLifePlan(r);else setError(safeLabel(r.message)||tr('Не удалось составить план удаления.','Failed to plan delete.'))})}>{tr('Удалить','Delete')}</Button>
                            {((lifeResult&&isJobId(lifeResult.operationId))||mgmtLife?.lastOperationId)&&<Button size="xs" variant="outline" color="orange" disabled={busy||uncertain} onClick={()=>{const opId=String((lifeResult&&isJobId(lifeResult.operationId)?lifeResult.operationId:mgmtLife?.lastOperationId)||'');modals.openConfirmModal({title:tr('Откатить операцию резервного туннеля?','Rollback reserve tunnel operation?'),children:<Text size="sm">{tr('Восстановить authorized_keys, правила фаервола и юнит из резервной копии операции ','Restore authorized_keys, firewall rules, and unit from backup for operation ')}{opId.slice(0,12)}…</Text>,labels:{confirm:tr('Откатить','Rollback'),cancel:tr('Отмена','Cancel')},onConfirm:()=>void locked(async()=>{const r=await run('tunnels.management.rollback',{operationId:opId},true);setLifeResult(r);const c=await run('tunnels.management.check',{nodeUuid:node});if(c.status==='ok')setLifeCheck(c)},true)})}}>{tr('Откат','Rollback')}</Button>}
                        </Group>
                        {mgmtLife&&<Stack gap={6}>
                            <Group gap="xs" wrap="wrap">
                                <Badge color={mgmtLife.enrolled?'green':'red'}>{tr('SSH-ключ','SSH enrolled')}: {mgmtLife.enrolled?'OK':'NO'}</Badge>
                                <Badge color={mgmtLife.sshReachable?'green':'red'}>SSH: {mgmtLife.sshReachable?'OK':'FAIL'}</Badge>
                                <Badge color={mgmtLife.keyOptionsOk?'green':'red'}>{tr('Опции permitopen','Key permitopen')}: {mgmtLife.keyOptionsOk?'OK':'NO'}</Badge>
                                <Badge color={mgmtLife.firewallRulesOk?'green':'red'}>{tr('Фаервол 2222','Firewall 2222')}: {mgmtLife.firewallRulesOk?'OK':'NO'}</Badge>
                                <Badge color={mgmtLife.persistentUnitInstalled?'green':'red'}>{tr('Юнит установлен','Unit installed')}: {mgmtLife.persistentUnitInstalled?'OK':'NO'}</Badge>
                                <Badge color={mgmtLife.persistentUnitEnabled?'green':'red'}>{tr('Автозапуск юнита','Unit enabled')}: {mgmtLife.persistentUnitEnabled?'OK':'NO'}</Badge>
                                <Badge color={mgmtLife.tunnelForwardOk?'green':'red'}>{tr('Проброс 127.0.0.1','Tunnel forward')}: {mgmtLife.tunnelForwardOk?'OK':'FAIL'}</Badge>
                                <Badge color={mgmtLife.nodeConnectedInPanel?'green':'red'}>{tr('Нода в панели','Node connected')}: {mgmtLife.nodeConnectedInPanel?'OK':'OFF'}</Badge>
                            </Group>
                            {mgmtLife.foreignRules.length>0&&<Alert color="red"><Text size="xs">{tr('Посторонние правила фаервола: ','Foreign firewall rules: ')}{mgmtLife.foreignRules.join('; ')}</Text></Alert>}
                            {mgmtLife.reasons.length>0&&<Alert color="yellow"><Stack gap={2}>{mgmtLife.reasons.map((msg,i)=><Text key={i} size="xs">{msg}</Text>)}</Stack></Alert>}
                        </Stack>}
                        {lifePlan&&isJobId(lifePlan.planId)&&<Card withBorder padding="xs"><Stack gap="xs">
                            <Text fw={600} size="xs">{tr('План операции','Operation plan')}: {safeLabel(lifePlan.action)}</Text>
                            {Array.isArray(lifePlan.plannedActions)&&lifePlan.plannedActions.map((a,i)=><Text key={i} size="xs">• {safeLabel(a)}</Text>)}
                            {Array.isArray(lifePlan.reasons)&&lifePlan.reasons.length>0&&<Alert color="red"><Stack gap={2}>{(lifePlan.reasons as string[]).map((msg,i)=><Text key={i} size="xs">{msg}</Text>)}</Stack></Alert>}
                            {lifePlan.safeToApply===true&&<>
                                <Checkbox checked={lifeConfirmed} disabled={busy} onChange={e=>setLifeConfirmed(e.currentTarget.checked)} label={tr('Подтверждаю применение операции на ноде с созданием бэкапа и возможностью отката','I confirm applying this operation on the node with backup and rollback')}/>
                                <Group><Button size="xs" color={lifePlan.action==='delete'?'red':lifePlan.action==='disable'?'orange':'green'} disabled={busy||!lifeConfirmed} onClick={()=>{const act=String(lifePlan.action);const pid=String(lifePlan.planId);modals.openConfirmModal({title:tr('Подтвердить операцию?','Confirm operation?'),children:<Text size="sm">{tr('Применить план ','Apply plan ')}{act} ({pid.slice(0,12)}…)?</Text>,labels:{confirm:tr('Применить','Apply'),cancel:tr('Отмена','Cancel')},onConfirm:()=>void locked(async()=>{setLifePlan(null);setLifeConfirmed(false);const applyAction=(act==='enable'?'tunnels.management.enable.apply':act==='disable'?'tunnels.management.disable.apply':'tunnels.management.delete.apply') as 'tunnels.management.enable.apply'|'tunnels.management.disable.apply'|'tunnels.management.delete.apply';const r=await run(applyAction,{planId:pid},true);setLifeResult(r);if(r.status!=='ok')setError(safeLabel(r.message)||tr('Операция не выполнена.','Operation failed.'));const c=await run('tunnels.management.check',{nodeUuid:node});if(c.status==='ok')setLifeCheck(c)},true)})}}>{tr('Применить','Apply')}</Button><Button size="xs" variant="subtle" onClick={()=>{setLifePlan(null);setLifeConfirmed(false)}}>{tr('Отмена','Cancel')}</Button></Group>
                            </>}
                        </Stack></Card>}
                        {lifeResult&&<Alert color={lifeResult.status==='ok'?'green':'red'}>
                            <Text size="xs">{lifeResult.status==='ok'?tr('Операция выполнена','Operation succeeded'):tr('Ошибка операции','Operation failed')}{safeLabel(lifeResult.action)?' ('+safeLabel(lifeResult.action)+')':''}{isJobId(lifeResult.operationId)?' · op='+String(lifeResult.operationId).slice(0,12)+'…':''}{safeLabel(lifeResult.backupDir)?' · backup='+safeLabel(lifeResult.backupDir):''} {safeLabel(lifeResult.message)}</Text>
                        </Alert>}
                    </Stack></Card>}
                    </>}
                </>:<>
                    <Select searchable label={tr('Входная нода','Entry node')} value={form.entryUuid||null} data={options.filter(n=>n.value!==form.exitUuid&&asRows(nodes.find(r=>r.uuid===n.value)?.sources).length>0)} disabled={blocked} onChange={v=>{const chosen=nodes.find(n=>n.uuid===v);const sources=asRows(chosen?.sources);update({entryUuid:v||'',sourceHostUuid:direct&&sources.length&&typeof sources[0].uuid==='string'?sources[0].uuid:'',...(direct&&typeof chosen?.suggestedClientPort==='number'?{clientPort:chosen.suggestedClientPort}:{}),...(direct&&v&&exit?{remark:`${safeLabel(chosen?.name)} → ${safeLabel(exit.name)}`.slice(0,100)}:{})})}}/>
                    <Select searchable label={tr('Выходная нода','Exit node')} value={form.exitUuid||null} data={options.filter(n=>n.value!==form.entryUuid&&(!direct||asRows(nodes.find(r=>r.uuid===n.value)?.sources).length>0))} disabled={blocked} onChange={v=>{const chosen=nodes.find(n=>n.uuid===v);const sources=asRows(chosen?.sources);update({exitUuid:v||'',...(direct?{exitSourceHostUuid:sources.length&&typeof sources[0].uuid==='string'?sources[0].uuid:'',...(typeof chosen?.suggestedExitPort==='number'?{bridgePort:chosen.suggestedExitPort}:{}),...(v&&entry?{remark:`${safeLabel(entry.name)} → ${safeLabel(chosen?.name)}`.slice(0,100)}:{})}:{})})}}/>
                    <Select searchable label={tr('Исходный VLESS REALITY хост','VLESS REALITY template host')} value={form.sourceHostUuid||null} data={catalogOptions(asRows(entry?.sources))} disabled={blocked||!entry} onChange={v=>update({sourceHostUuid:v||''})}/>
                    {direct&&<Select searchable label={tr('Исходный VLESS REALITY хост выхода','Exit VLESS REALITY template host')} value={form.exitSourceHostUuid||null} data={catalogOptions(asRows(exit?.sources))} disabled={blocked||!exit} onChange={v=>update({exitSourceHostUuid:v||''})}/>}
                    {!direct&&<Select clearable searchable label={tr('Промежуточный узел (опционально)','Intermediate jump node (optional)')} placeholder={tr('Напрямую (без промежуточного узла)','Direct (no jump node)')} value={form.jumpUuid||null} data={jumpSelectOptions(catalog,form.entryUuid,form.exitUuid)} disabled={blocked} onChange={v=>update({jumpUuid:v||null})}/>}
                    {[entry,exit].filter(n=>n?.sshEnrolled!==true&&typeof n?.uuid==='string').map(n=><SshEnrollmentFeature key={safeLabel(n?.uuid)} nodeUuid={safeLabel(n?.uuid)} nodeName={safeLabel(n?.name)}/>)}
                    <TextInput label={tr('Название в подписке','Subscription name')} value={form.remark} maxLength={100} disabled={blocked} onChange={e=>update({remark:e.currentTarget.value})}/>
                    <MultiSelect searchable label={tr('Сквады подписки','Subscription squads')} value={form.squadUuids} data={catalogOptions(catalog.squads)} disabled={blocked} onChange={v=>update({squadUuids:v})}/>
                    <details><summary>{tr('Дополнительные порты','Advanced ports')}</summary><Stack mt="xs" gap="xs">
                        {([['clientPort',tr('Клиентский порт','Client port')],['bridgePort',tr('Порт VLESS выхода','Exit VLESS port')],['sshPort',tr('Порт отдельного SSH сервиса','Dedicated SSH service port')],['tunnelPort',tr('Локальный порт туннеля','Local tunnel port')]] as const).filter(([field])=>!direct||field==='clientPort'||field==='bridgePort').map(([field,label])=><NumberInput key={field} disabled={blocked} min={1024} max={65535} allowDecimal={false} label={label} value={form[field]} onChange={v=>update({[field]:v})}/>)}
                    </Stack></details>
                </>}
                <Group grow><Button disabled={blocked||!payload} onClick={()=>void locked(preview)}>{tr('Проверить и подготовить','Preview and prepare')}</Button><Button variant="default" disabled={busy} onClick={()=>void locked(()=>refresh())}>{tr('Обновить','Refresh')}</Button></Group>
                {!direct&&preflightHops.length>0&&<Card withBorder padding="sm"><Stack gap="xs">
                    <Text fw={600} size="sm">{tr('Проверка доступности по шагам (preflight)','Per-hop connectivity preflight')}</Text>
                    <Stack gap={4}>{preflightHops.map(h=><Group key={h.key} justify="space-between" wrap="wrap"><Text size="xs">{hopLabel(h.key)}{h.detail?' — '+h.detail:''}</Text><Badge size="xs" color={h.ok?'teal':h.key==='directExitToEntry'&&form.jumpUuid?'yellow':'red'}>{h.ok?'OK':h.key==='directExitToEntry'&&form.jumpUuid?tr('НЕДОСТУПЕН (нужен jump)','UNREACHABLE (jump used)'):'FAIL'}</Badge></Group>)}</Stack>
                    {!form.jumpUuid&&preflightHops.some(h=>h.key==='directExitToEntry'&&!h.ok)&&<Text size="xs" c="orange">{tr('Прямое соединение выход → вход недоступно. Выберите промежуточный узел выше и повторите проверку.','Direct exit → entry connection is unreachable. Select an intermediate jump node above and retry.')}</Text>}
                </Stack></Card>}
                {plan&&<Alert title={tr('План изменений','Change plan')} color="blue"><Stack gap="xs">
                    <Text size="sm">{type==='management'?safeLabel(selected?.name):`${safeLabel(entry?.name)} → ${safeLabel(exit?.name)}`}</Text>
                    {safeLabel(plan.message)&&<Text size="sm">{safeLabel(plan.message)}</Text>}{Array.isArray(plan.steps)&&plan.steps.map((step,i)=>safeLabel(step)&&<Text size="sm" key={i}>{safeLabel(step)}</Text>)}
                    <Checkbox disabled={busy} checked={confirmed} onChange={v=>setConfirmed(v.currentTarget.checked)} label={tr('Подтверждаю план, бэкап и возможное краткое переподключение только выбранных нод','Confirm plan, backup and potential brief reconnect of selected nodes only')}/>
                    <Button disabled={busy||!confirmed} onClick={()=>void locked(apply,true)}>{tr('Применить','Apply')}</Button>
                </Stack></Alert>}
                {status&&<Alert color={cascade&&check.tunnelHealthy===false?'orange':'blue'}><Stack gap="xs"><Group><Badge>{displayState(status.state||status.status)}</Badge>{status.enabled!==undefined&&<Badge color={status.enabled===true?'teal':'gray'}>{status.enabled===true?tr('Резерв включён','Fallback enabled'):tr('Резерв выключен','Fallback disabled')}</Badge>}{status.owned!==undefined&&<Badge color={status.owned===true?'orange':'teal'}>{status.owned===true?tr('Реверсный маршрут','Reverse path'):tr('Прямой маршрут','Direct path')}</Badge>}</Group>{cascade&&<>
                    {check.tunnelHealthy!==null&&<Badge color={check.tunnelHealthy?'teal':'orange'}>{check.tunnelHealthy?(direct?tr('VLESS между нодами работает','Inter-node VLESS works'):tr('Сервисы туннеля работают','Tunnel services running')):(direct?tr('Прямое соединение не подтверждено','Direct link unconfirmed'):tr('Туннель недоступен','Tunnel unavailable'))}</Badge>}
                    {check.hostPublished!==null&&<Badge color={check.hostPublished?'teal':'orange'}>{check.hostPublished?tr('Хост опубликован','Host published'):tr('Хост не опубликован','Host not published')}</Badge>}
                    {direct&&status.checkScope==='inter_node_vless_probe'&&<Text size="sm" c="dimmed">{tr('Проверка VLESS между нодами и ожидаемого IP выхода. Клиентский маршрут проверен при создании.','Inter-node VLESS and expected egress IP check. Client route was tested at creation.')}</Text>}{check.listenerOnly&&<Text size="sm" c="dimmed">{tr('Проверены только сервисы и локальные порты; повторной проверки клиентского трафика нет.','Only services and local listeners checked; client data path was not re-tested.')}</Text>}
                    </>}<Text size="sm">{safeLabel(status.message)||safeLabel(status.reason)}</Text></Stack></Alert>}
                {result&&<Alert color={result.status==='ok'?'teal':'orange'}><Text size="sm">{result.status==='ok'?tr('Сервер подтвердил операцию. Проверьте статус.','Server confirmed operation. Check status.'):tr('Операция не подтверждена.','Operation not confirmed.')} {safeLabel(result.message)||safeLabel(result.reason)} {safeLabel(result.rollback)} {cascade&&(direct?result.directProbe===true:result.tunnelProbe===true)&&result.vlessProbe===true&&(direct?tr('Прямой и клиентский VLESS проверены при создании.','Direct and client VLESS verified during creation.'):tr('Туннель и клиентский VLESS проверены при создании.','Tunnel and client VLESS were verified during creation.'))}</Text></Alert>}
            </>}
        </Stack>
    </Modal>
}
