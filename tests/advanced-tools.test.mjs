import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { ROUTES } from '../src/shared/constants/routes.ts'
import { sections } from '../src/pages/dashboard/maintenance/maintenance.model.ts'
import { maintenanceDestinations, selectedNodeUuid, subscriptionDestinations } from '../src/pages/dashboard/advanced/advanced.model.ts'

test('each maintenance setting has exactly one canonical shortcut', () => {
    assert.deepEqual(maintenanceDestinations.map(d => d.section), [...sections])
    for (const d of maintenanceDestinations) {
        const url = new URL(d.href, 'https://example.test')
        assert.equal(url.pathname, ROUTES.DASHBOARD.TOOLS.ADVANCED_MAINTENANCE)
        assert.equal(url.searchParams.get('section'), d.section)
    }
})

test('subscription links reach existing settings, rules, templates and page config', () => {
    assert.deepEqual(subscriptionDestinations.map(d => d.href), [
        ROUTES.DASHBOARD.MANAGEMENT.SUBSCRIPTION_SETTINGS,
        ROUTES.DASHBOARD.MANAGEMENT.RESPONSE_RULES,
        '/dashboard/templates/XRAY_JSON',
        ROUTES.DASHBOARD.SUBPAGE_CONFIGS.ROOT
    ])
})

test('the node selector never automatically substitutes a different node', () => {
    const nodes = [{uuid:'a'}, {uuid:'b'}]
    assert.equal(selectedNodeUuid(nodes, 'b'), 'b')
    assert.equal(selectedNodeUuid(nodes, 'c'), null)
    assert.equal(selectedNodeUuid(nodes, null), null)
    assert.equal(selectedNodeUuid(undefined, 'a'), null)
})

test('advanced is registered in both menus and authenticated dashboard routing', () => {
    for (const kind of ['desktop','mobile']) {
        const menu=readFileSync(new URL('../src/app/layouts/dashboard/main-layout/menu-sections/'+kind+'-menu-sections.ts', import.meta.url),'utf8')
        assert.match(menu,/name: t\('constants\.advanced-tools'\),\s*href: ROUTES\.DASHBOARD\.TOOLS\.ADVANCED/)
        assert.match(menu,/href: ROUTES\.DASHBOARD\.MAINTENANCE/)
    }
    const router=readFileSync(new URL('../src/app/router/router.tsx',import.meta.url),'utf8')
    assert.match(router,/<Route element=\{<AdvancedPage \/>\} path=\{ROUTES\.DASHBOARD\.TOOLS\.ADVANCED\}/)
    assert.match(router,/<Route element=\{<AuthGuard \/>\}>/)
})

test('advanced entry reuses the actual node features and scoped WARP settings', () => {
    const page=readFileSync(new URL('../src/pages/dashboard/advanced/advanced.page.tsx',import.meta.url),'utf8')
    for (const component of ['BridgeWizardFeature','NodeInstallWizardFeature','NodePluginsShortcutFeature','SelfStealSitesFeature','SshEnrollmentFeature','WarpNativePanel','ClientAutoBalancerWidget','SubscriptionAdvancedFeature']) {
        assert.match(page,new RegExp('<'+component+'\\b'))
    }
    assert.match(page,/<WarpNativePanel key=\{node\.uuid\} nodeUuid=\{node\.uuid\}/)
    assert.match(page,/showModal\('nodes_createNodeModal'\)/)
    assert.match(page,/showModal\('nodes_nodeSshTerminal', \{node\}\)/)
    const router=readFileSync(new URL('../src/app/router/router.tsx',import.meta.url),'utf8')
    assert.match(router,/<Route element=\{<MaintenancePage backToAdvanced \/>\} path=\{ROUTES\.DASHBOARD\.TOOLS\.ADVANCED_MAINTENANCE\}/)
})


test('WARP Native exposes a synchronized node picker without scrolling',()=>{
    const page=readFileSync(new URL('../src/pages/dashboard/advanced/advanced.page.tsx',import.meta.url),'utf8')
    const warp=page.slice(page.indexOf('<Text fw={600}>WARP Native</Text>'))
    assert.match(warp,/label=\{l\('Нода для WARP Native'/)
    assert.match(warp,/value=\{uuid\} onChange=\{setSelected\}/)
    assert.match(warp,/n\.isConnected/)
    assert.match(warp,/<WarpNativePanel key=\{node\.uuid\} nodeUuid=\{node\.uuid\}/)
    assert.doesNotMatch(warp,/Выберите ноду в разделе выше/)
})
