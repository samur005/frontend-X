import { ActionIcon, Alert, Badge, Button, Card, FileButton, Flex, Group, Modal, Pagination, Select, SimpleGrid, Stack, Text, TextInput, Tooltip } from '@mantine/core'
import { useClipboard } from '@mantine/hooks'
import { notifications } from '@mantine/notifications'
import type { GetNodeCommand } from '@remnawave/backend-contract'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbWorldWww } from 'react-icons/tb'

import { showModal } from '@shared/_modals/show-modal'

import { makeSelfStealCommand, MAX_WEB_UPLOAD, SELFSTEAL_CATALOG, type SelfStealTemplate } from './selfsteal-command'

interface IProps { node: GetNodeCommand.Response['response']; buttonLabel?: boolean }
const PAGE_SIZE = 12

// A read-only preview: no embedded scripts, forms, frames, or navigation.
async function previewHtml(template: SelfStealTemplate, signal: AbortSignal) {
    const path = template.path.split('/').map(encodeURIComponent).join('/')
    const url = `https://raw.githubusercontent.com/${template.repository}/${template.ref}/${path}${template.source === 'nothing' ? '' : '/index.html'}`
    const resp = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
    if (!resp.ok) throw new Error('Preview unavailable')
    const html = await resp.text()
    if (html.length > 2000000) throw new Error('Preview too large')
    const doc = new DOMParser().parseFromString(html, 'text/html')
    doc.querySelectorAll('script,form,iframe,object,embed,base,meta[http-equiv]').forEach(x=>x.remove())
    doc.querySelectorAll('a').forEach(x=>x.removeAttribute('href'))
    for (const element of doc.querySelectorAll('*')) {
        for (const attr of Array.from(element.attributes)) {
            if (attr.name.startsWith('on')) element.removeAttribute(attr.name)
        }
    }
    const base = doc.createElement('base')
    base.href = url
    const csp = doc.createElement('meta')
    csp.httpEquiv = 'Content-Security-Policy'
    csp.content = "default-src 'none'; img-src https://raw.githubusercontent.com data:; style-src 'unsafe-inline' https://raw.githubusercontent.com; font-src https://raw.githubusercontent.com data:; base-uri https://raw.githubusercontent.com; form-action 'none'; frame-src 'none'; connect-src 'none'"
    doc.head.prepend(csp, base)
    return '<!doctype html>' + doc.documentElement.outerHTML
}

export const SelfStealSitesFeature = ({node,buttonLabel=false}: IProps) => {
    const { i18n } = useTranslation()
    const ru = i18n.language.startsWith('ru')
    const label=(r:string,e:string)=>ru?r:e
    const clipboard=useClipboard({timeout:1500})
    const [opened,setOpened]=useState(false)
    const [search,setSearch]=useState('')
    const [source,setSource]=useState('all')
    const [page,setPage]=useState(1)
    const [preview,setPreview]=useState<SelfStealTemplate|null>(null)
    const [html,setHtml]=useState('')
    const [error,setError]=useState('')
    const [upload,setUpload]=useState<File|null>(null)
    const [busy,setBusy]=useState(false)
    const [task,setTask]=useState<{title:string; command:string}|null>(null)
    const listed=useMemo(()=>SELFSTEAL_CATALOG.filter(i=>(source==='all'||i.source===source)&&
        (i.title+' '+i.category+' '+i.path).toLowerCase().includes(search.toLowerCase().trim())),[source,search])
    const pages=Math.max(1,Math.ceil(listed.length/PAGE_SIZE))
    useEffect(()=>{
        if(!preview)return
        const c=new AbortController()
        setHtml('');setError('')
        previewHtml(preview,c.signal).then(setHtml).catch(()=>{if(!c.signal.aborted)setError(label('Предпросмотр недоступен. Откройте оригинал.','Preview unavailable. Open the source.'))})
        return ()=>c.abort()
        // Preview depends only on the chosen pinned template.
    },[preview,ru])

    const openTask=(title:string,command:string)=>{setTask({title,command});setPreview(null)}
    const prepareUpload=async()=>{
        if(!upload)return
        setBusy(true)
        try{
            if(upload.size>MAX_WEB_UPLOAD)throw new Error(label('Для файлов >512 КБ используйте rr selfsteal upload на сервере.','For files >512 KB use rr selfsteal upload on the server.'))
            openTask(label('Загрузить свой сайт','Upload custom site'),makeSelfStealCommand('upload',undefined,{name:upload.name,content:new Uint8Array(await upload.arrayBuffer())}))
        }catch(e){notifications.show({color:'red',message:e instanceof Error?e.message:String(e)})}
        finally{setBusy(false)}
    }
    const name=label('Сайт-заглушка','SelfSteal site')
    return <>
        {buttonLabel ? <Button onClick={()=>setOpened(true)} variant="light" leftSection={<TbWorldWww size={18}/>}>{name}</Button> :
            <Tooltip label={name}><ActionIcon aria-label={name} onClick={()=>setOpened(true)} size="lg" variant="soft" color="teal"><TbWorldWww size={22}/></ActionIcon></Tooltip>}
        <Modal opened={opened} onClose={()=>{setOpened(false);setPreview(null);setTask(null)}} title={name+' · '+node.name} size="xl" centered>
            <Stack gap="md">
                <Alert color="teal" variant="light">
                    {label('Меняется только статический сайт выбранной ноды. Xray, инбаунды, сертификаты и контейнеры не перезапускаются. Перед заменой создаётся резервная копия.','Only the selected node’s static site is changed; Xray, inbounds, certificates and containers are not restarted. The old site is backed up.')}
                </Alert>
                <Group grow>
                    <Button variant="light" onClick={()=>openTask(label('Проверить текущий сайт','Inspect current site'),makeSelfStealCommand('status'))}>{label('Текущий сайт','Current site')}</Button>
                    <Button variant="light" color="orange" onClick={()=>openTask(label('Восстановить предыдущий сайт','Restore previous site'),makeSelfStealCommand('rollback'))}>{label('Откат','Rollback')}</Button>
                </Group>
                <Group align="end">
                    <FileButton onChange={setUpload} accept=".html,.htm,.zip">{props=><Button {...props} variant="outline">{label('Свой HTML / ZIP','Custom HTML / ZIP')}</Button>}</FileButton>
                    {upload&&<Text size="sm" truncate>{upload.name}</Text>}
                    {upload&&<Button loading={busy} onClick={()=>void prepareUpload()}>{label('Подготовить загрузку','Prepare upload')}</Button>}
                </Group>
                <Text size="xs" c="dimmed">{label('Через веб-терминал до 512 КБ. Для больших ZIP: rr selfsteal upload /путь/файл.zip на ноде.','Web terminal limit: 512 KB. For larger ZIP files use rr selfsteal upload /path/file.zip on the node.')}</Text>
                <Flex gap="sm" direction={{base:'column',sm:'row'}}>
                    <TextInput style={{flex:1}} placeholder={label('Поиск среди шаблонов','Search templates')} value={search} onChange={e=>{setSearch(e.currentTarget.value);setPage(1)}}/>
                    <Select value={source} allowDeselect={false} onChange={v=>{setSource(v??'all');setPage(1)}} data={[{value:'all',label:label('Все коллекции','All collections')},{value:'simple',label:'Simple Web'},{value:'sni',label:'SNI'},{value:'nothing',label:'Nothing SNI'}]}/>
                </Flex>
                <Text c="dimmed" size="sm">{listed.length} {label('шаблонов','templates')}</Text>
                <SimpleGrid cols={{base:1,sm:2}}>
                    {listed.slice((Math.min(page,pages)-1)*PAGE_SIZE,Math.min(page,pages)*PAGE_SIZE).map(i=><Card key={i.id} withBorder padding="sm">
                        <Stack gap={6}>
                            <Group justify="space-between"><Badge variant="light">{i.source}</Badge><Text c="dimmed" size="xs">{i.category}</Text></Group>
                            <Text fw={600} size="sm">{i.title}</Text>
                            <Group grow>
                                <Button variant="default" size="compact-sm" onClick={()=>setPreview(i)}>{label('Предпросмотр','Preview')}</Button>
                                <Button size="compact-sm" onClick={()=>openTask(label('Применить: ','Apply: ')+i.title,makeSelfStealCommand('apply',i))}>{label('Выбрать','Select')}</Button>
                            </Group>
                        </Stack>
                    </Card>)}
                </SimpleGrid>
                <Group justify="center"><Pagination total={pages} value={Math.min(page,pages)} onChange={setPage} size="sm"/></Group>
            </Stack>
        </Modal>
        <Modal opened={!!preview} onClose={()=>setPreview(null)} title={preview?.title} size="xl" centered>
            {preview&&<Stack>
                {html?<iframe title={preview.title} sandbox="" srcDoc={html} style={{width:'100%',height:360,border:0,background:'white',pointerEvents:'none'}}/>:<Text c="dimmed">{error||label('Загрузка…','Loading…')}</Text>}
                <Group>
                    <Button component="a" href={preview.preview??preview.sourceUrl} target="_blank" rel="noopener noreferrer" variant="default">{label('Открыть оригинал','Open source')}</Button>
                    <Button onClick={()=>openTask(label('Применить: ','Apply: ')+preview.title,makeSelfStealCommand('apply',preview))}>{label('Выбрать','Select')}</Button>
                </Group>
            </Stack>}
        </Modal>
        <Modal opened={!!task} onClose={()=>setTask(null)} title={task?.title} centered>
            {task&&<Stack>
                <Text>{label('Сервер: ','Server: ')}{node.name} · {node.address}. {label('Для выполнения нужен SSH-доступ root.','Root SSH access is required.')}</Text>
                <Button onClick={()=>{const pendingSelfsteal={nodeUuid:node.uuid,...task};setTask(null);setOpened(false);showModal('nodes_nodeSshTerminal',{node,pendingSelfsteal})}}>{label('Открыть SSH и выполнить','Open SSH and execute')}</Button>
                <Button variant="outline" onClick={()=>clipboard.copy(task.command)}>{clipboard.copied?label('Скопировано','Copied'):label('Копировать команду','Copy command')}</Button>
                <Text c="dimmed" size="xs">{label('Операция выполнится только после подтверждения в подключённом SSH-терминале. Код результата появится там.','The operation runs only upon confirmation in the connected SSH terminal. The result appears there.')}</Text>
            </Stack>}
        </Modal>
    </>
}
