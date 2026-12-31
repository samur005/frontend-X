import { Alert, Badge, Button, Checkbox, Code, Group, Loader, Modal, NumberInput, PasswordInput, Radio, Stack, Text, Textarea, TextInput } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbKey } from 'react-icons/tb'

import { executeMaintenance } from '@pages/dashboard/maintenance/maintenance.api'
import { asRecord, resolveQueuedResult, safeLabel, type Action, type Data } from '@pages/dashboard/maintenance/maintenance.model'
import classes from './ssh-enrollment.module.css'

import { enrollmentPayload, fingerprintMatches, parseEnrollmentPreview, validCredential, validSshPort, type AuthMethod, type EnrollmentPreview } from './ssh-enrollment.model'
import { ReserveAutoResult } from '../../tunnels/reserve-auto-result'
const wait = (signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
    if (signal?.aborted) { reject(signal.reason); return }
    const stop = () => { clearTimeout(timer); signal?.removeEventListener('abort', stop); reject(signal?.reason) }
    const timer = setTimeout(() => { signal?.removeEventListener('abort', stop); resolve() }, 1000)
    signal?.addEventListener('abort', stop, { once: true })
})
async function run(action: Action, payload: Data, confirm = false, signal?: AbortSignal) {
    return asRecord(await resolveQueuedResult(await executeMaintenance(action, payload, confirm, signal),
        (id, s) => executeMaintenance('job.status', { id }, false, s), wait, signal, 240))
}
interface Props {
    nodeUuid: string
    nodeName?: string
    onVerified?: () => void
}

export function SshEnrollmentFeature({ nodeUuid, nodeName, onVerified }: Props) {
    const { i18n } = useTranslation()
    const tr = (r: string, e: string) => i18n.language.startsWith('ru') ? r : e
    const mobile = useMediaQuery('(max-width: 640px)')
    const [opened, setOpened] = useState(false)
    const [mode, setMode] = useState<'idle' | 'reading' | 'applying'>('idle')
    const [port, setPort] = useState<number | string>(22)
    const [result, setResult] = useState<Data>({})
    const [preview, setPreview] = useState<EnrollmentPreview | null>(null)
    const [verifiedFingerprint, setVerifiedFingerprint] = useState('')
    const [auth, setAuth] = useState<AuthMethod>('password')
    const [credential, setCredential] = useState('')
    const [confirmed, setConfirmed] = useState(false)
    const [error, setError] = useState('')
    const current = useRef<AbortController | null>(null)
    const applying = useRef(false)
    const busy = mode !== 'idle'
    const validPort = validSshPort(port)
    const verified = result.enrolled === true && result.verified === true
    const previewReady = !!preview && preview.port === port
    const fpMatch = previewReady && fingerprintMatches(preview,verifiedFingerprint)
    const secure = window.location.protocol === 'https:'
    const credentialValid = validCredential(auth,credential)

    function clearCredential() {
        setCredential(''); setConfirmed(false)
    }
    function clearPreview() {
        setPreview(null); setVerifiedFingerprint(''); clearCredential()
    }
    function close() {
        if (applying.current) return
        current.current?.abort(); clearPreview(); setError(''); setMode('idle'); setOpened(false)
    }
    async function readStatus(signal?: AbortSignal) {
        setMode('reading'); setError(''); clearPreview()
        try {
            const response = await run('ssh.enrollment.status', { nodeUuid }, false, signal)
            if (signal?.aborted) return
            setResult(response)
            if (response.status !== 'ok') setError(safeLabel(response.message) || tr('Не удалось проверить SSH.', 'Could not verify SSH.'))
        } catch { if (!signal?.aborted) setError(tr('Сервис SSH недоступен. Проверьте обновление панели.', 'SSH service unavailable. Check the panel update.')) }
        finally { if (!signal?.aborted) setMode('idle') }
    }
    useEffect(() => {
        if (!opened) return
        const controller = new AbortController()
        current.current = controller
        void readStatus(controller.signal)
        return () => { controller.abort(); current.current = null }
        // Query on opening; periodic node data refresh must not reset operator input.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [opened, nodeUuid])

    async function inspect() {
        if (!validPort || busy || verified) return
        const controller = new AbortController()
        current.current = controller
        clearPreview(); setError(''); setMode('reading')
        try {
            const response = await run('ssh.enrollment.inspect', { nodeUuid, port }, false, controller.signal)
            if (controller.signal.aborted) return
            setResult(response)
            const checked = parseEnrollmentPreview(response,port)
            if (checked) setPreview(checked)
            else if (response.status !== 'ok' || response.enrolled !== true) setError(safeLabel(response.message) || tr('Не удалось проверить ключ сервера.', 'Could not check the server key.'))
        } catch { if (!controller.signal.aborted) setError(tr('Проверка SSH не завершилась. Данные не отправлялись на ноду.', 'SSH check failed. No credentials were sent to the node.')) }
        finally { if (!controller.signal.aborted) setMode('idle') }
    }

    async function apply() {
        if (!fpMatch || !preview || busy || applying.current) return
        const request = enrollmentPayload(nodeUuid,preview,verifiedFingerprint,auth,credential,confirmed,secure)
        if (!request) return
        applying.current = true
        setMode('applying'); setError('')
        // Do not put credentials in storage/query cache. Clear the controlled
        // inputs immediately, even when the request fails.
        clearCredential()
        try {
            const response = await run('ssh.enrollment.apply', request, true)
            setResult(response); clearPreview()
            if (response.status === 'ok' && response.verified === true) onVerified?.()
            else setError(safeLabel(response.message) || tr('Служебный ключ не подтверждён.', 'Dedicated key not verified.'))
        } catch {
            clearPreview()
            setResult({ status: 'unknown' })
            setError(tr('Связь прервана. Статус неизвестен: проверьте SSH перед новой попыткой.', 'Connection interrupted; result unknown. Check SSH status before retrying.'))
        } finally {
            request.credential = ''
            applying.current = false; setMode('idle')
        }
    }

    const busyApply = mode === 'applying'
    return <>
        <Button variant="light" leftSection={<TbKey size={18}/>} onClick={()=>setOpened(true)}>
            {tr('Настроить SSH для мостов','Set up bridge SSH')}
        </Button>
        <Modal opened={opened} onClose={close} title={tr('SSH-доступ для мостов','Bridge SSH access') + (nodeName ? ' · ' + nodeName : '')}
            centered size="md" fullScreen={mobile} closeOnClickOutside={!busyApply} closeOnEscape={!busyApply} withCloseButton={!busyApply}>
            <Stack gap="sm">
                <Alert color="blue">{tr('Одноразовый доступ root: панель создаёт отдельный ключ и сохраняет его на сервере панели. Ключ работает только с IP панели. Маршруты, порты и настройки ноды не меняются.', 'One-time root access: the panel creates a dedicated key stored on the panel host. It is restricted to that host’s source IP. Node routes, ports, and settings remain unchanged.')}</Alert>
                {typeof result.resolvedIpv4 === 'string' && <Group><Text size="sm">{tr('IP ноды','Node IP')}:</Text><Code>{safeLabel(result.resolvedIpv4)}</Code><Badge color={verified?'green':'gray'}>{verified?tr('SSH проверен','SSH verified'):result.enrolled===true?tr('Цель сохранена','Target saved'):tr('Не подключено','Not enrolled')}</Badge></Group>}
                {mode === 'reading' && <Group><Loader size="sm"/><Text size="sm">{tr('Проверка…','Checking…')}</Text></Group>}
                {result.reserveAuto!==undefined&&<ReserveAutoResult value={result.reserveAuto} tr={tr}/>}
                {verified && <Alert color="green">{tr('SSH root проверен. Нода доступна для создания мостов. Повторно вводить пароль или ключ не нужно.', 'Root SSH verified. This node is ready for bridge creation. No need to enter the password or key again.')}</Alert>}
                {result.enrolled === true && !verified && <Alert color="orange">{tr('Цель существует, но не проверена. Существующий ключ не заменяется автоматически; исправьте его через rr.', 'Existing target not verified. Its key is never replaced automatically; correct it through rr.')}</Alert>}
                {result.enrolled !== true && result.status !== 'unknown' && <>
                    <NumberInput label={tr('Порт SSH','SSH port')} min={1} max={65535} value={port} allowDecimal={false} disabled={busy} onChange={v=>{setPort(v);clearPreview()}}/>
                    <Button disabled={!validPort||busy} variant="light" onClick={()=>void inspect()}>{tr('Получить отпечаток ключа сервера','Get server host-key fingerprint')}</Button>
                </>}
                {!!preview && previewReady && <>
                    <Alert color="yellow" title={tr('Обязательная проверка сервера','Server verification required')}>
                        <Stack gap="xs">
                            <Text size="sm">{tr('На ноде через уже доверенную консоль выполните команду ниже. Не копируйте отпечаток из этого окна без независимой проверки.', 'Run the command below on the node from an already trusted console. Do not copy the displayed fingerprint without independent verification.')}</Text>
                            <Code block>ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub</Code>
                            <Text size="xs">{tr('Получено от IP','Received from IP')} {safeLabel(preview.resolvedIpv4)}:{safeLabel(preview.port)}</Text>
                            <Code block>{safeLabel(preview.fingerprint)}</Code>
                            <TextInput autoComplete="off" spellCheck={false} required disabled={busy} label={tr('Введите отпечаток из доверенной консоли','Enter fingerprint from trusted console')} value={verifiedFingerprint} onChange={e=>{setVerifiedFingerprint(e.currentTarget.value);clearCredential()}} placeholder="SHA256:…"/>
                            {fpMatch && <Badge color="green">{tr('Отпечаток совпадает','Fingerprint matches')}</Badge>}
                        </Stack>
                    </Alert>
                    {fpMatch && <>
                        {!secure ? <Alert color="red">{tr('Ввод учётных данных разрешён только по HTTPS.','Credential entry requires HTTPS.')}</Alert> : <>
                            <Radio.Group label={tr('Способ одноразового входа','One-time authentication')} value={auth} onChange={v=>{setAuth(v==='key'?'key':'password');clearCredential()}}>
                                <Group mt="xs"><Radio disabled={busy} value="password" label={tr('Пароль root','Root password')}/><Radio disabled={busy} value="key" label={tr('SSH-ключ','SSH key')}/></Group>
                            </Radio.Group>
                            {auth==='password' ? <PasswordInput autoComplete="new-password" disabled={busy} label={tr('Пароль root','Root password')} value={credential} maxLength={1024} onChange={e=>setCredential(e.currentTarget.value)}/>
                                : <Textarea autoComplete="off" spellCheck={false} disabled={busy} minRows={4} maxLength={12288} classNames={{input:classes.privateKey}} label={tr('Приватный SSH-ключ без passphrase','Unencrypted private SSH key')} value={credential} onChange={e=>setCredential(e.currentTarget.value)} placeholder="-----BEGIN OPENSSH PRIVATE KEY-----"/>}
                            <Text size="xs" c="dimmed">{tr('Введённый пароль или личный ключ не сохраняется. Служебный ключ root добавляется в authorized_keys с отдельной резервной копией.', 'The entered password or personal key is never saved. A dedicated root key is appended to authorized_keys with a separate backup.')}</Text>
                            <Checkbox checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.currentTarget.checked)} label={tr('Подтверждаю проверенный отпечаток и установку отдельного ключа root.','I confirm the verified fingerprint and installation of a dedicated root key.')}/>
                            <Button disabled={!confirmed||!credentialValid||busy} loading={busyApply} onClick={()=>void apply()}>{tr('Настроить и проверить SSH','Enroll and verify SSH')}</Button>
                        </>}
                    </>}
                </>}
                {busyApply && <Alert color="blue">{tr('Установка и проверка служебного ключа. Не закрывайте окно.','Installing and verifying the dedicated key. Keep this window open.')}</Alert>}
                {!!error && <Alert color="red">{error}</Alert>}
                <Group justify="space-between">
                    <Button variant="default" disabled={busyApply} onClick={close}>{tr('Закрыть','Close')}</Button>
                    <Button variant="light" disabled={busy} onClick={()=>{const c=new AbortController();current.current=c;void readStatus(c.signal)}}>{tr('Проверить состояние','Check status')}</Button>
                </Group>
            </Stack>
        </Modal>
    </>
}
