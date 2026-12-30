import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

const page = readFileSync(new URL('../src/pages/dashboard/advanced/advanced.page.tsx', import.meta.url), 'utf8')
const regions = [...page.matchAll(/<Accordion\.Item value="([^"]+)">([\s\S]*?)<\/Accordion\.Item>/g)]
const section = key => regions.find(region => region[1] === key)?.[2]

test('advanced uses six collapsible accessible sections, all closed initially', () => {
    assert.deepEqual(regions.map(region => region[1]), ['nodes','panel-ip-migration','tunnels','subscriptions','maintenance','network'])
    assert.match(page, /<Accordion [^>]+order=\{3\}[^>]+defaultValue=\{null\}[^>]+keepMounted keepMountedMode="display-none"/)
    assert.doesNotMatch(page, /<Accordion [^>]*\bmultiple[\s=>]/)
    assert.match(page, /minHeight: 56/)
    for (const [, , child] of regions) {
        assert.match(child, /<Accordion\.Control [^>]*[\s\S]+?<\/Accordion\.Control>/)
        assert.match(child, /<Accordion\.Panel>[\s\S]+?<\/Accordion\.Panel>/)
    }
})

test('actions remain discoverable in their sections and both node selectors stay synchronized', () => {
    assert.match(section('nodes'), /nodes_createNodeModal/)
    for (const component of ['SelfStealSitesFeature','NodePluginsShortcutFeature','SshEnrollmentFeature','NodeInstallWizardFeature']) {
        assert.ok(section('nodes').includes('<'+component))
    }
    assert.match(section('panel-ip-migration'), /<PanelIpMigrationFeature/)
    assert.match(section('tunnels'), /setBridgeOpen\(true\)/)
    assert.match(section('tunnels'), /<TunnelsFeature/)
    assert.match(page, /<BridgeWizardFeature/)
    assert.match(section('subscriptions'), /<ClientAutoBalancerWidget/)
    assert.match(section('subscriptions'), /<SubscriptionAdvancedFeature/)
    assert.match(section('subscriptions'), /subscriptionDestinations\.map/)
    assert.match(section('maintenance'), /maintenanceDestinations\.map/)
    assert.match(section('network'), /<WarpNativePanel/)
    for (const key of ['nodes','network']) assert.match(section(key), /value=\{uuid\} onChange=\{setSelected\}/)
    assert.match(section('network'), /ROUTES\.DASHBOARD\.MANAGEMENT\.CONFIG_PROFILES/)
    assert.match(section('network'), /ROUTES\.DASHBOARD\.MANAGEMENT\.HOSTS/)
})
