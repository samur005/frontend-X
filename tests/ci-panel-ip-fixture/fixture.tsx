import '@mantine/core/styles.css'
import { MantineProvider } from '@mantine/core'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import { AdvancedPage } from '../../src/pages/dashboard/advanced/advanced.page'
import { ROUTES } from '../../src/shared/constants/routes'
import { refreshes } from './stubs'

const marker = document.getElementById('result')!
const assert = (condition: unknown, detail: string) => { if (!condition) throw new Error(detail) }
const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
async function waitFor<T>(check: () => T | undefined | false | null, detail: string): Promise<T> {
    for (let i=0;i<100;i++) {
        const value = check()
        if (value) return value
        await pause(40)
    }
    throw new Error(detail)
}
const visible = () => document.body.innerText
const button = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('button')].find(element => element.textContent?.trim() === label)
const label = (name: string) => [...document.querySelectorAll<HTMLLabelElement>('label')].find(element => element.textContent?.trim() === name)
const input = (name: string) => label(name)?.control as HTMLInputElement | undefined
const setInput = (name: string, value: string) => {
    const field = input(name)
    assert(field, 'Missing input '+name)
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, value)
    field!.dispatchEvent(new Event('input',{bubbles:true}))
}
const clickLabel = (name: string) => {
    const field=label(name)
    assert(field,'Missing checkbox '+name)
    field!.click()
}

createRoot(document.getElementById('root')!).render(
    <MantineProvider defaultColorScheme="dark">
        <BrowserRouter><Routes><Route path={ROUTES.DASHBOARD.TOOLS.ADVANCED} element={<AdvancedPage/>}/></Routes></BrowserRouter>
    </MantineProvider>
)

async function exercise() {
    assert(window.location.pathname === ROUTES.DASHBOARD.TOOLS.ADVANCED,'Not on actual Advanced entry path')
    assert(window.innerWidth < 768,'Not a mobile-width viewport')
    const entry = await waitFor(() => button('Смена IP панели'),'Missing new Advanced accordion entry')
    assert(entry.getAttribute('aria-expanded') === 'false','New accordion did not start collapsed')
    assert(!visible().includes('Старый IPv4 панели'),'Collapsed wizard visible')
    entry.click()
    await waitFor(() => entry.getAttribute('aria-expanded') === 'true','Wizard did not open')
    await waitFor(() => input('Старый IPv4 панели'),'Wizard fields missing')
    setInput('Старый IPv4 панели','192.0.2.10')
    setInput('Новый IPv4 панели','0.0.0.0/0')
    clickLabel('Fixture direct')
    await waitFor(() => visible().includes('Введите один IPv4-адрес без маски или диапазона.'),'CIDR validation missing')
    assert(!visible().includes('План по выбранным нодам'),'Plan accepted a broad CIDR')
    setInput('Новый IPv4 панели','198.51.100.20')
    await waitFor(() => visible().includes('План по выбранным нодам'),'Valid plan did not appear')
    assert(visible().includes('203.0.113.11:23456'),'Configured custom management target missing')
    assert(visible().includes('192.0.2.10/32') && visible().includes('198.51.100.20/32'),'Exact /32 source pair missing')
    assert(visible().includes('TCP 23456'),'Custom port not retained')
    assert(visible().includes('не доказывает прямую доступность TCP'),'Current-status limitation missing')
    const refresh=button('Обновить статус нод')
    assert(refresh,'Refresh action missing')
    refresh!.click()
    await waitFor(() => refreshes === 1,'Read-only status refresh not invoked exactly once')
    await waitFor(() => !visible().includes('Не в сети'),'Status did not follow refreshed data')
    clickLabel('Fixture proxy')
    await waitFor(() => visible().includes('Реальный источник соединения может отличаться.'),'Proxied path warning missing')
    assert(visible().includes('Требуют отдельной проверки: 1'),'Separate review target not counted')
    assert((visible().match(/Добавить:/g) ?? []).length === 1,'Rule guidance offered for proxied path')
    clickLabel('Я проверил подключение этой ноды с нового сервера (ручная отметка)')
    await waitFor(() => visible().includes('Ручные отметки: 1/1'),'Manual verification not tracked')
    setInput('Новый IPv4 панели','203.0.113.41')
    await waitFor(() => visible().includes('203.0.113.41/32') && visible().includes('Ручные отметки: 0/1'),'Old manual confirmation carried to changed scope')
    const panelId = entry.getAttribute('aria-controls')
    const panel = panelId ? document.getElementById(panelId) : null
    if (panel) assert(panel.scrollWidth <= panel.clientWidth + 2,'Wizard horizontal overflow at mobile width')
    button('Снять выбор')!.click()
    await waitFor(() => !visible().includes('План по выбранным нодам'),'Plan retained unselected targets')
    assert(refreshes === 1,'Unexpected additional status operation')
    marker.textContent='MIGRATION_ADVANCED_BROWSER_PASS'
}
void exercise().catch(error => { marker.textContent='MIGRATION_ADVANCED_BROWSER_FAIL: '+String(error) })
