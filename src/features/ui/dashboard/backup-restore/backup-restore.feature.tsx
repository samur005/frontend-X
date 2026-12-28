import { Alert, Badge, Button, Card, Checkbox, Group, Modal, Select, Stack, Text, Title } from '@mantine/core'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { executeMaintenance } from '@pages/dashboard/maintenance/maintenance.api'
import { asRecord, asRows, canClearPendingRestore, formatSize, isBackupId, isJobId, isRestorePlanId, parsePendingRestore,
    resolveQueuedResult, restoreApplyPayload, restoreRecoveryPayload, restoreStatusMatches, type Action, type Data, type PendingRestore } from '@pages/dashboard/maintenance/maintenance.model'

const delay = (signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
    if (signal?.aborted) { reject(signal.reason); return }
    const abort = () => {clearTimeout(timer); signal?.removeEventListener('abort',abort); reject(signal?.reason)}
    const timer=setTimeout(()=>{signal?.removeEventListener('abort',abort); resolve()},1000)
    signal?.addEventListener('abort',abort,{once:true})
})

const pendingKey='rwx.restore.pending.v1'
function readPending():PendingRestore|null {
    try {return parsePendingRestore(JSON.parse(window.sessionStorage.getItem(pendingKey)??'null'))}
    catch {return null}
}
function savePending(value:PendingRestore|null) {
    try {
        if(value)window.sessionStorage.setItem(pendingKey,JSON.stringify(value))
        else window.sessionStorage.removeItem(pendingKey)
    } catch { /* exact server journal remains authoritative */ }
}

export function BackupRestoreFeature({supported, backups, disabled}: {supported:Set<Action>; backups:Data[]; disabled:boolean}) {
    const { i18n } = useTranslation()
    const ru = i18n.language?.toLowerCase().startsWith('ru')
    const tr = (r:string,e:string)=>ru?r:e
    const [backupId,setBackupId]=useState<string|null>(null)
    const [busy,setBusy]=useState(false)
    const [applying,setApplying]=useState(false)
    const [plan,setPlan]=useState<Data|null>(null)
    const [cachePlan,setCachePlan]=useState<Data|null>(null)
    const [pending,setPending]=useState<PendingRestore|null>(readPending)
    const [restoreStatus,setRestoreStatus]=useState<Data|null>(null)
    const [statusBusy,setStatusBusy]=useState(false)
    const [statusError,setStatusError]=useState(false)
    const [submissionMessage,setSubmissionMessage]=useState('')
    const [confirmMode,setConfirmMode]=useState<'apply'|'recover'|null>(null)
    const [ack,setAck]=useState(false)
    const [error,setError]=useState('')
    const active=useRef<AbortController|null>(null)
    const statusRequest=useRef<AbortController|null>(null)
    const statusSupported=supported.has('backup.restore.status')
    const pendingPlanId=pending?.restorePlanId
    useEffect(()=>()=>{active.current?.abort();statusRequest.current?.abort()},[])

    const refreshStatus=async(id?:string)=>{
        if(!statusSupported||applying)return
        statusRequest.current?.abort()
        const controller=new AbortController();statusRequest.current=controller
        setStatusBusy(true);setStatusError(false)
        try {
            const payload=isRestorePlanId(id)?{restorePlanId:id}:{}
            const result=asRecord(await resolveQueuedResult(await executeMaintenance('backup.restore.status',payload,false,controller.signal),
                (jobId,signal)=>executeMaintenance('job.status',{id:jobId},false,signal),delay,controller.signal,60))
            if(!controller.signal.aborted)setRestoreStatus(result)
        } catch {if(!controller.signal.aborted)setStatusError(true)}
        finally{if(statusRequest.current===controller){statusRequest.current=null;if(!controller.signal.aborted)setStatusBusy(false)}}
    }
    useEffect(()=>{
        if(statusSupported&&!applying)void refreshStatus(pendingPlanId)
        return ()=>{statusRequest.current?.abort()}
        // New status after initial mount, correlation change, and completion
        // of a single submission. No retry loop across the panel outage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    },[statusSupported,pendingPlanId,applying])

    const choices=backups.filter(b=>isBackupId(b.id)).map(b=>({value:b.id as string,label:b.id as string}))
    if(!supported.has('backup.restore.plan'))return null
    const selected=isBackupId(backupId)&&choices.some(c=>c.value===backupId)
    const valid=selected && plan?.status==='ok' && plan.backupId===backupId && plan.archiveSha256Verified===true && plan.manifestValid===true && plan.tocListed===true
    const applyPayload=valid?restoreApplyPayload(supported,plan,backupId):null
    const recoveryPayload=restoreRecoveryPayload(supported,restoreStatus)
    const pendingStatus=pending&&restoreStatusMatches(restoreStatus,pending)?restoreStatus:null
    const clearPending=pending&&canClearPendingRestore(pendingStatus,pending)
    const phase=restoreStatus?.lastRestorePhase
    const restoreInProgress=restoreStatus?.activeOperation===true && restoreStatus?.recoveryRequired===true
    const blocked=busy||applying||disabled||!!pending||restoreInProgress
    const reason=(key:unknown)=>{
        switch(key) {
            case 'checksum_mismatch': return tr('Контрольная сумма архива не совпадает.','Archive checksum mismatch.')
            case 'invalid_manifest': case 'invalid_archive': return tr('Архив повреждён или содержит неподдерживаемые файлы.','Archive is damaged or contains unsupported files.')
            case 'archive_too_large': return tr('Архив превышает безопасные лимиты проверки.','Archive exceeds safe inspection limits.')
            case 'insufficient_space': case 'insufficient_restore_space': return tr('Недостаточно места для проверки или восстановления.','Not enough space for verification or restore.')
            case 'invalid_database_dump': case 'invalid_database_toc': return tr('Дамп PostgreSQL не прошёл проверку.','PostgreSQL dump failed verification.')
            case 'postgres_check_unavailable': return tr('Проверка pg_restore недоступна на сервере.','pg_restore verification is unavailable.')
            case 'validation_timed_out': return tr('Проверка превысила лимит времени.','Verification timed out.')
            case 'archive_changed': return tr('Архив изменился во время проверки.','Archive changed during inspection.')
            case 'restore_config_not_identical': return tr('Конфигурация отличается от архива; применение запрещено.','Current configuration does not match the archive.')
            case 'cache_durable_migration_requires_real_rehearsal': return tr('Подготовка постоянного хранилища пока доступна только в виде плана.','Durable cache migration is currently plan-only.')
            case 'possible_external_writes_manual_review': return tr('Возможно, кандидат уже принимал внешние записи. Автоматический откат запрещён, требуется проверка администратором.','Candidate may have accepted external writes. Automatic rollback is forbidden; administrator review required.')
            default:return tr('Операция недоступна или проверка не прошла.','Operation is unavailable or verification failed.')
        }
    }
    const phaseText=(name:unknown)=>{
        switch(name){
            case 'queued':return tr('В очереди','Queued')
            case 'starting':return tr('Запуск операции','Starting operation')
            case 'preparing_input':case 'verified_input':return tr('Проверка и копирование архива','Verifying and copying archive')
            case 'prepared':case 'stage_intent':case 'stage_ready':return tr('Подготовка отдельной базы','Staging separate database')
            case 'quiesce_intent':return tr('Остановка записи','Quiescing writers')
            case 'safety_backup_intent':case 'safety_backup_verified':return tr('Страховочная копия','Emergency backup')
            case 'cache_prepare_intent':case 'cache_prepared':return tr('Подготовка кэша','Preparing cache')
            case 'database_cutover_intent':case 'database_cutover_verified':return tr('Переключение базы','Switching database')
            case 'cache_cutover_intent':case 'cache_cutover_verified':case 'app_start_intent':return tr('Переключение кэша и запуск панели','Switching cache and starting panel')
            case 'cutover_committed':case 'committed_ingress_recovery_required':return tr('Данные применены, запуск доступа','Data committed, restoring access')
            case 'rollback_intent':case 'rollback_committed':return tr('Восстановление исходного состояния','Rolling back to original state')
            case 'completed':return tr('Восстановление завершено','Restore completed')
            case 'rolled_back':return tr('Исходные данные восстановлены','Original state recovered')
            case 'stage_failed':case 'stage_abandoned':case 'input_aborted':case 'request_refused':return tr('Операция не применена','Operation was not applied')
            case 'plan_expired_no_operation':return tr('План истёк, применение не запущено','Plan expired; operation not started')
            case 'plan_not_submitted':return tr('Запуск ещё не подтверждён сервером','Server has not confirmed submission yet')
            case 'submission_unknown':return tr('Результат отправки пока неизвестен','Submission outcome is not known yet')
            case 'recovery_required':return tr('Требуется восстановление','Recovery required')
            default:return tr('Проверка состояния','Checking restore state')
        }
    }
    const check = async()=>{
        if(!isBackupId(backupId)||!selected||blocked||active.current)return
        const controller=new AbortController();active.current=controller;setBusy(true);setError('');setPlan(null)
        const id=backupId
        try{
            const value=asRecord(await resolveQueuedResult(await executeMaintenance('backup.restore.plan',{backupId:id},false,controller.signal),
                (jobId,signal)=>executeMaintenance('job.status',{id:jobId},false,signal),delay,controller.signal,300))
            if(controller.signal.aborted)return
            if(value.status!=='ok'){setError(reason(value.reason));return}
            if(value.backupId!==id||value.archiveSha256Verified!==true||value.manifestValid!==true||value.tocListed!==true){setError(tr('Сервер не подтвердил полный план проверки.','The server did not confirm the verification plan.'));return}
            setPlan(value)
        }catch{if(!controller.signal.aborted)setError(tr('Не удалось получить результат проверки. Мастер не изменял рабочую базу.','Could not obtain verification result. The wizard did not alter the live database.'))}
        finally{if(active.current===controller){active.current=null;if(!controller.signal.aborted)setBusy(false)}}
    }
    const checkCache=async()=>{
        if(!supported.has('backup.restore.cache.plan')||blocked||active.current)return
        const controller=new AbortController();active.current=controller;setBusy(true);setCachePlan(null);setError('')
        try {
            const value=asRecord(await resolveQueuedResult(await executeMaintenance('backup.restore.cache.plan',{},false,controller.signal),
                (jobId,signal)=>executeMaintenance('job.status',{id:jobId},false,signal),delay,controller.signal,120))
            if(!controller.signal.aborted)setCachePlan(value)
        }catch{if(!controller.signal.aborted)setError(tr('Не удалось подготовить план хранения кэша.','Could not prepare the cache storage plan.'))}
        finally{if(active.current===controller){active.current=null;if(!controller.signal.aborted)setBusy(false)}}
    }
    const submitConfirmed=async()=>{
        if(!ack||applying||disabled||active.current)return
        const mode=confirmMode
        const payload=mode==='apply'?applyPayload:mode==='recover'?recoveryPayload:null
        if(!payload||mode==='apply'&&pending)return
        const observed=mode==='apply'?parsePendingRestore({backupId:applyPayload?.backupId,restorePlanId:payload.restorePlanId}):
            parsePendingRestore({backupId:restoreStatus?.backupId,restorePlanId:payload.restorePlanId})
        if(!observed)return
        // Persist only non-secret correlation identifiers before sending.
        // Never repeat a restore mutation after timeout/connection loss.
        savePending(observed);setPending(observed);setRestoreStatus(null)
        setConfirmMode(null);setAck(false);setApplying(true);setPlan(null);setSubmissionMessage('')
        const controller=new AbortController();active.current=controller
        try{
            const receipt=asRecord(await executeMaintenance(mode==='apply'?'backup.restore.apply':'backup.restore.recover',payload,true,controller.signal))
            if(!controller.signal.aborted)setSubmissionMessage(isJobId(receipt.jobId)?
                tr('Запрос принят. Панель может временно отключиться; не повторяйте операцию.','Request accepted. Panel may temporarily disconnect; do not repeat the operation.'):
                tr('Запрос отправлен. Подтвердите результат по журналу состояния.','Request sent. Verify the result against the restore journal.'))
        }catch{
            if(!controller.signal.aborted)setSubmissionMessage(tr('Ответ потерян или недоступен. Не отправляйте запрос повторно. Проверьте журнал после восстановления доступа.','Response was lost or unavailable. Do not resubmit. Check the journal after access returns.'))
        }finally{if(active.current===controller){active.current=null;if(!controller.signal.aborted)setApplying(false)}}
    }
    const stateLabel=(v:unknown)=>v==='same'?tr('Без изменений','Unchanged'):v==='replace'?tr('Замена','Replace'):v==='add'?tr('Добавление','Add'):v==='keep'?tr('Останется как есть (не в архиве)','Keep (not in archive)'):tr('Не проверено','Unverified')
    const configChanges=asRows(plan?.configChanges)
    return <Card withBorder padding="md" radius="md"><Stack gap="sm">
        <Title order={4}>{tr('Восстановление резервной копии','Restore backup')}</Title>
        <Text size="sm" c="dimmed">{tr('Выберите существующий локальный управляемый архив. Проверка не останавливает сервисы, не меняет базу и не выводит содержимое конфигурации.','Select an existing locally managed archive. Inspection does not stop services, modify the database or expose configuration contents.')}</Text>
        {statusSupported&&<Card withBorder padding="sm"><Stack gap="xs">
            <Group justify="space-between"><Text fw={600} size="sm">{tr('Состояние восстановления','Restore status')}</Text>
                <Button size="xs" variant="light" onClick={()=>void refreshStatus(pendingPlanId)} loading={statusBusy} disabled={applying}>{tr('Проверить состояние','Check status')}</Button>
            </Group>
            {pending&&<Alert color="orange">{submissionMessage||tr('Есть ранее отправленная операция. Проверяйте её состояние; не запускайте восстановление повторно, даже если панель отключилась.','A previously submitted operation is pending. Check its status; do not resubmit even if the panel disconnected.')}</Alert>}
            {statusError&&<Text size="sm" c="dimmed">{tr('Связь с панелью временно недоступна. После возвращения доступа откройте мастер и проверьте состояние.','Panel access is temporarily unavailable. Reopen this wizard and check status after access returns.')}</Text>}
            {typeof phase==='string'&&(!pending||pendingStatus)&&<Alert color={phase==='completed'?'teal':phase==='rolled_back'?'yellow':phase==='recovery_required'?'red':'blue'}>
                <Text fw={600} size="sm">{phaseText(phase)}</Text>
                {restoreStatus?.recoveryRequired===true&&restoreStatus.reason==='possible_external_writes_manual_review'&&<Text size="sm">{reason(restoreStatus.reason)}</Text>}
            </Alert>}
            {pending&&clearPending&&<Button size="xs" variant="light" onClick={()=>{savePending(null);setPending(null);setPlan(null);setSubmissionMessage('')}}>{tr('Завершить проверку состояния / новый план','Finish status check / new plan')}</Button>}
            {recoveryPayload&&<Button size="xs" color="orange" variant="light" disabled={applying||busy||disabled} onClick={()=>{setAck(false);setConfirmMode('recover')}}>{tr('Продолжить восстановление по журналу','Resume recovery from journal')}</Button>}
        </Stack></Card>}
        <Select label={tr('Резервная копия','Backup archive')} data={choices} value={backupId} searchable disabled={blocked||!choices.length} onChange={v=>{setBackupId(v);setPlan(null);setError('')}} placeholder={tr('Выберите архив','Select an archive')}/>
        <Button variant="light" disabled={!selected||blocked} loading={busy&&!cachePlan} onClick={check}>{tr('Проверить архив и подготовить план','Verify backup and prepare plan')}</Button>
        {error&&<Alert color="red">{error}</Alert>}
        {valid&&plan&&<Stack gap="xs">
            <Group gap="xs"><Badge color="teal">{tr('SHA-256 совпадает','SHA-256 matches')}</Badge><Badge color="teal">{tr('Состав проверен','Manifest verified')}</Badge><Badge color="teal">pg_restore --list</Badge></Group>
            <Text size="sm">{tr('Размер архива','Archive size')}: {formatSize(plan.archiveBytes)} · {tr('Дамп БД','DB dump')}: {formatSize(plan.dumpBytes)}</Text>
            <Text size="sm">{tr('Версии PostgreSQL','PostgreSQL versions')}: {String(plan.dumpServerMajor??'—')} → {String(plan.currentServerMajor??'—')}</Text>
            {plan.samePostgresMajor!==true&&<Alert color="orange">{tr('Совместимость основных версий PostgreSQL не подтверждена.','PostgreSQL major-version compatibility is not confirmed.')}</Alert>}
            <Text fw={600} size="sm">{tr('План изменений конфигурации','Configuration change plan')}</Text>
            {configChanges.map((item,i)=><Group key={i} justify="space-between"><Text size="sm">{typeof item.name==='string'?item.name:'—'}</Text><Text size="xs" c="dimmed">{stateLabel(item.change)}</Text></Group>)}
            {plan.sameConfigDatabaseCandidate===false&&<Alert color="orange">{tr('Конфигурация или версия БД отличаются; восстановление только базы недопустимо.','Configuration or DB version differs; database-only restore is not permitted.')}</Alert>}
            {plan.restoreRehearsed!==true&&<Alert color="yellow">{tr('Проверка оглавления дампа не доказывает успешное восстановление. Полная квалификация выбранного сервера ещё не подтверждена.','A valid dump TOC does not prove a successful restore. Full qualification of this server is not confirmed.')}</Alert>}
            {applyPayload&&<Alert color="orange">{tr('План действует 5 минут и одноразовый. Повторно проверяйте архив, если срок истёк.','This plan is valid for 5 minutes and single-use. Verify the archive again if it expires.')}</Alert>}
        </Stack>}
        {supported.has('backup.restore.cache.plan')&&<Card withBorder padding="sm"><Stack gap="xs">
            <Text fw={600} size="sm">{tr('Постоянное хранилище кэша','Durable cache storage prerequisite')}</Text>
            <Button size="xs" variant="light" disabled={blocked} onClick={checkCache}>{tr('Проверить и подготовить план','Inspect and prepare plan')}</Button>
            {cachePlan&&<Alert color={cachePlan.status==='ok'?'yellow':'orange'}>{cachePlan.status==='ok'?
                <Stack gap="xs"><Text size="sm">{tr('Новый том /data сохраняет существующий сокет и остальные настройки. Для применения потребуется остановка панели, полный новый бэкап, снимок RDB и исходного контейнера.','A new /data volume preserves the socket and all other settings. Apply requires maintenance downtime, a fresh backup, an RDB snapshot and original container snapshot.')}</Text>
                <Text size="sm">{tr('Том','Volume')}: {typeof cachePlan.newNamedVolume==='string'?cachePlan.newNamedVolume:'—'}</Text>
                <Text fw={600} size="sm">{tr('Только план. Автоматическое пересоздание кэша отключено.','Plan only. Automatic cache recreation is disabled.')}</Text></Stack>:reason(cachePlan.reason)}</Alert>}
        </Stack></Card>}
        {!applyPayload&&<Alert color="orange">{tr('Автоматическое применение доступно только после квалификации сервера и проверки конкретного архива. Действующие настройки не изменяются.','Automatic apply is available only after server qualification and verification of the selected archive. Live settings are unchanged.')}</Alert>}
        <Button color="red" variant="light" disabled={!applyPayload||blocked} onClick={()=>{setAck(false);setConfirmMode('apply')}}>{applyPayload?tr('Восстановить базу','Restore database'):tr('Восстановить (пока недоступно)','Restore (not yet available)')}</Button>
        <Modal opened={confirmMode!==null} onClose={()=>{if(!applying)setConfirmMode(null)}} centered
            title={confirmMode==='recover'?tr('Подтвердите восстановление по журналу','Confirm journal recovery'):tr('Подтвердите восстановление базы','Confirm database restore')}>
            <Stack gap="sm">
                <Alert color="red">{confirmMode==='recover'?
                    tr('Будет продолжена только найденная операция восстановления. Не запускайте другие операции с панелью до завершения.','Only the identified restore operation will be recovered. Do not run other panel operations until completion.'):
                    tr('Текущие данные базы и подписки будут заменены данными из проверенного архива. Панель временно остановится; перед заменой создаётся страховочная копия. Конфигурация не заменяется.','Current database and subscription data will be replaced by the verified archive. Panel will temporarily stop; an emergency backup is created before replacement. Configuration is not replaced.')}</Alert>
                {confirmMode==='apply'&&applyPayload&&<Text size="sm">{applyPayload.backupId}</Text>}
                <Checkbox checked={ack} onChange={e=>setAck(e.currentTarget.checked)} label={tr('Понимаю последствия и подтверждаю только эту операцию.','I understand the consequences and confirm only this operation.')}/>
                <Group justify="flex-end"><Button variant="default" onClick={()=>setConfirmMode(null)}>{tr('Отмена','Cancel')}</Button>
                    <Button color="red" disabled={!ack||applying||(confirmMode==='apply'?!applyPayload:!recoveryPayload)} onClick={()=>void submitConfirmed()}>{tr('Подтвердить','Confirm')}</Button></Group>
            </Stack>
        </Modal>
    </Stack></Card>
}
