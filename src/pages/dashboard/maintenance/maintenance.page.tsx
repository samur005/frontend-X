import { ActionIcon, Alert, Badge, Box, Button, Card, Code, CopyButton, Group, Loader, Stack, Tabs, Text, Tooltip } from '@mantine/core'
import { modals } from '@mantine/modals'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { TbAlertCircle, TbArrowLeft, TbArchive, TbChecks, TbCloudDownload, TbNetwork, TbRefresh, TbServer, TbShieldCheck, TbTools, TbWorld } from 'react-icons/tb'
import { Page, PageHeaderShared } from '@shared/ui'
import { ROUTES } from '@shared/constants'
import { downloadBackup, executeMaintenance, getMaintenanceStatus } from './maintenance.api'
import { getMaintenanceText, type TextKey, type Translate } from './maintenance.locales'
import { MaintenanceSection } from './maintenance.sections'
import { asRecord, isBackupId, isJobId, isManualResult, parseCapabilities, parseJob, parseSection, safeLabel, sections, statusActions, type Data, type Operation, type Section } from './maintenance.model'
import classes from './maintenance.module.css'

const icons={components:TbServer,backups:TbArchive,checker:TbChecks,netbird:TbNetwork,ipv6:TbWorld,certificates:TbShieldCheck,updates:TbCloudDownload,automation:TbTools}
const confirmText:Partial<Record<Operation,TextKey>>={
    'components.restart':'confirmRestart','backup.create':'confirmCreate','backup.prune':'confirmPrune','checker.check':'confirmCheck','netbird.join':'confirmGuidance','netbird.migrate':'confirmGuidance','certificates.renew':'confirmGuidance','updates.apply':'confirmGuidance','automation.update':'confirmAutomation'
}
const guidance:Partial<Record<Operation,string>>={ 'netbird.join':'9 → 1', 'netbird.migrate':'9 → 2 → 1', 'certificates.renew':'12 → 1','updates.apply':'13 / 3 → 3' }
type ActiveJob={id:string;action:Operation;state:'queued'|'running'|'pending';startedAt:number}
type Notice={kind:'error'|'completed'|'manual';action?:Operation;result?:unknown;download?:boolean}

function ManualGuidance({action,result,t}:{action?:Operation;result:unknown;t:Translate}) {
    const data=asRecord(result)
    // Menu paths are display-only. Copy just the known CLI entry point, never a server-provided command or script.
    const menu=typeof data.menuPath==='string' && /^[0-9\s→/]{1,40}$/.test(data.menuPath) ? data.menuPath : action?guidance[action]:undefined
    const command=typeof data.command==='string' && /^rr(?:\s*→\s*[0-9]+){1,4}$/.test(data.command) ? data.command.slice(3).trim() : undefined
    return <Stack gap="xs"><Text size="sm">{t('manualIntro')}</Text><Group><Code>rr</Code><CopyButton value="rr">{({copied,copy})=><Button variant="light" size="xs" onClick={copy}>{t(copied?'copied':'copy')}</Button>}</CopyButton><Code>{command||menu||'—'}</Code></Group></Stack>
}

export function MaintenancePage({ backToAdvanced = false }: { backToAdvanced?: boolean } = {}) {
    const { t: translate, i18n } = useTranslation()
    const t=getMaintenanceText(i18n.resolvedLanguage||i18n.language||'en')
    const queryClient=useQueryClient()
    const [params,setParams]=useSearchParams()
    const section=parseSection(params.get('section'))
    const [job,setJob]=useState<ActiveJob|null>(null)
    const [operationBusy,setOperationBusy]=useState(false)
    const [notice,setNotice]=useState<Notice|null>(null)
    const lock=useRef(false)
    const mounted=useRef(false)
    useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[])
    const caps=useQuery({queryKey:['maintenance','capabilities'],queryFn:({signal})=>executeMaintenance('capabilities',{},false,signal),retry:false,staleTime:30000})
    const supported=useMemo(()=>parseCapabilities(caps.data),[caps.data])
    const statusAction=statusActions[section]
    const status=useQuery({queryKey:['maintenance','status',statusAction],queryFn:({signal})=>getMaintenanceStatus(statusAction,signal),enabled:caps.isSuccess&&supported.has(statusAction),retry:false,staleTime:30000,refetchOnWindowFocus:false,refetchOnReconnect:false})
    const data=asRecord(status.data)
    const finish=useCallback((action:Operation,result:unknown)=>{
        if(!mounted.current)return
        const resultObject=asRecord(result)
        const failed=['error','failed','unavailable'].includes(safeLabel(resultObject.status))
        setNotice({kind:isManualResult(result)?'manual':failed?'error':'completed',action,result})
        // Refresh this operation's specific read-only status without relying on currently selected tab.
        const checkedAction = ({ 'checker.check':'checker.status', 'netbird.check':'netbird.status', 'updates.check':'updates.status' } as const)[action as 'checker.check'|'netbird.check'|'updates.check']
        if (checkedAction && !isManualResult(result)) queryClient.setQueryData(['maintenance','status',checkedAction],result)
        else void queryClient.invalidateQueries({queryKey:['maintenance','status']})
        setOperationBusy(false);setJob(null);lock.current=false
    },[queryClient])
    const fail=useCallback(()=>{if(mounted.current){setNotice({kind:'error'});setOperationBusy(false);setJob(null);lock.current=false}},[])
    const readJob=useCallback(async(current:ActiveJob,signal?:AbortSignal)=>{
        const result=await executeMaintenance('job.status',{id:current.id},false,signal)
        const state=parseJob(result)
        if(!state)throw new Error('maintenance.invalid_job')
        if(state.state==='failed'){fail();return null}
        if(state.state==='succeeded'){finish(current.action,state.result);return null}
        return state.state
    },[fail,finish])
    useEffect(()=>{
        if(!job||job.state==='pending')return
        const controller=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined
        const poll=async()=>{
            try {
                const state=await readJob(job,controller.signal)
                if(!state||controller.signal.aborted||!mounted.current)return
                if(Date.now()-job.startedAt>600000){setJob({...job,state:'pending'});return}
                if(state!==job.state){setJob({...job,state});return}
                timer=setTimeout(()=>void poll(),2000)
            } catch {
                // A failed polling response does not imply the server-side job failed.
                if(!controller.signal.aborted&&mounted.current)setJob({...job,state:'pending'})
            }
        }
        timer=setTimeout(()=>void poll(),1000)
        return()=>{controller.abort();if(timer)clearTimeout(timer)}
    },[job,readJob])
    const run=async(action:Operation,payload:Data={},confirm=false)=>{
        if(!mounted.current||lock.current||!supported.has(action))return
        lock.current=true;setOperationBusy(true);setNotice(null)
        try {
            const result=await executeMaintenance(action,payload,confirm)
            if(!mounted.current)return
            const resultObject=asRecord(result)
            if(isJobId(resultObject.jobId)) {
                setJob({id:resultObject.jobId,action,state:supported.has('job.status')?'queued':'pending',startedAt:Date.now()});return
            }
            finish(action,result)
        } catch {fail()}
    }
    const perform=(action:Operation,payload:Data={})=>{
        if(lock.current||!supported.has(action))return
        const message=confirmText[action]
        if(!message){void run(action,payload,false);return}
        const target = action==='components.restart' ? safeLabel(payload.name) : action==='backup.prune' ? safeLabel(payload.keep) : action==='automation.update' && typeof payload.name==='string' ? `${safeLabel(payload.name)} (${t(payload.enabled===true?'enabled':'disabled')})` : ''
        modals.openConfirmModal({title:t('confirmation'),centered:true,children:<Stack gap="xs"><Text size="sm">{t(message)}</Text>{target&&<Code>{target}</Code>}</Stack>,labels:{confirm:t('confirm'),cancel:t('cancel')},confirmProps:{color:action==='backup.prune'?'red':undefined},onConfirm:()=>void run(action,payload,true)})
    }
    const download=(id:string)=>{
        if(lock.current||!isBackupId(id)||!(supported.has('backup.status')||supported.has('backup.list')))return
        modals.openConfirmModal({title:t('download'),centered:true,children:<Stack gap="xs"><Text size="sm">{t('confirmDownload')}</Text><Text size="xs" style={{overflowWrap:'anywhere'}}>{id}</Text></Stack>,labels:{confirm:t('download'),cancel:t('cancel')},onConfirm:()=>{
            if(lock.current||!mounted.current)return
            lock.current=true;setOperationBusy(true);setNotice(null)
            void downloadBackup(id).catch(()=>{if(mounted.current)setNotice({kind:'error',download:true})}).finally(()=>{lock.current=false;if(mounted.current)setOperationBusy(false)})
        }})
    }
    const refresh=()=>{void caps.refetch();if(caps.isSuccess&&supported.has(statusAction))void status.refetch()}
    const rerunJob=()=>{if(job&&supported.has('job.status')&&job.state==='pending')setJob({...job,state:'queued',startedAt:Date.now()})}
    return <Page title={t('title')}>
        <PageHeaderShared title={t('title')} description={t('description')} icon={<TbTools size={24}/>} actions={<Tooltip label={t('refresh')} withArrow><ActionIcon size="input-md" variant="light" aria-label={t('refresh')} loading={caps.isFetching||status.isFetching} onClick={refresh}><TbRefresh size={24}/></ActionIcon></Tooltip>}/>
        <Stack gap="md">
            {backToAdvanced && <Button component={Link} to={ROUTES.DASHBOARD.TOOLS.ADVANCED} variant="subtle" leftSection={<TbArrowLeft size={17}/>} style={{alignSelf:'flex-start'}}>{translate('constants.advanced-tools')}</Button>}
            {notice&&<Alert variant="light" color={notice.kind==='error'?'red':notice.kind==='manual'?'yellow':'teal'} withCloseButton onClose={()=>setNotice(null)} icon={<TbAlertCircle size={18}/>} title={notice.kind==='manual'?t('manual'):notice.kind==='completed'?t('jobSucceeded'):t('jobFailed')}>
                {notice.kind==='manual'?<ManualGuidance action={notice.action} result={notice.result} t={t}/>:notice.kind==='completed'?t('operationComplete'):t(notice.download?'downloadFailed':'operationFailed')}
            </Alert>}
            {job&&<Card withBorder><Stack gap="xs"><Group justify="space-between"><Badge color={job.state==='pending'?'yellow':'blue'}>{t(job.state==='queued'?'jobQueued':job.state==='running'?'jobRunning':'jobPending')}</Badge>{job.state==='pending'&&supported.has('job.status')?<Button size="xs" onClick={rerunJob}>{t('checkJob')}</Button>:job.state!=='pending'&&<Loader size="sm"/>}</Group></Stack></Card>}
            <Tabs value={section} onChange={(value)=>{if(value){const next=new URLSearchParams(params);next.set('section',parseSection(value));setParams(next)}}}>
                <Tabs.List className={classes.tabList}>{sections.map((key:Section)=>{const Icon=icons[key];return <Tabs.Tab key={key} value={key} leftSection={<Icon size={17}/>} className={classes.tab}>{t(key)}</Tabs.Tab>})}</Tabs.List>
            </Tabs>
            {caps.isPending?<Group justify="center" py="xl"><Loader/><Text c="dimmed">{t('loading')}</Text></Group>:caps.isError||supported.size===0?<Alert title={t('unavailable')} color="orange" icon={<TbAlertCircle/>}>{t('unavailableDetail')}</Alert>:!supported.has(statusAction)?<Alert color="orange" icon={<TbAlertCircle/>}>{t('sectionUnavailable')}</Alert>:status.isPending?<Group justify="center" py="xl"><Loader/><Text c="dimmed">{t('loading')}</Text></Group>:status.isError?<Alert color="red" icon={<TbAlertCircle/>}>{t('operationFailed')}</Alert>:<Box className={classes.panel}><MaintenanceSection key={section} section={section} data={data} supported={supported} busy={operationBusy} t={t} perform={perform} download={download}/></Box>}
        </Stack>
    </Page>
}
