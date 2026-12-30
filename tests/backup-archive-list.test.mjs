import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import ts from 'typescript'
import * as model from '../src/pages/dashboard/maintenance/maintenance.model.ts'
import { getMaintenanceText } from '../src/pages/dashboard/maintenance/maintenance.locales.ts'

// Compile this small, dependency-light TSX component without adding a test framework.
const componentUrl = new URL('../src/pages/dashboard/maintenance/backup-archive-list.tsx', import.meta.url)
const require = createRequire(componentUrl)
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const { Button, MantineProvider } = require('@mantine/core')
const { outputText } = ts.transpileModule(readFileSync(componentUrl, 'utf8'), {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
})
const moduleExports = {}
new Function('require', 'exports', outputText)(
    id => id === './maintenance.model' ? model : require(id),
    moduleExports,
)
const { BackupArchiveList } = moduleExports

const first = 'rwx-20261229T133025Z-0f5cca1a8f3a.tar.gz'
const second = 'rwx-20261228T223940Z-c78ceab7301d.tar.gz'
const hash = 'a'.repeat(64)
const rows = [
    { id: first, createdAt: '2026-12-29 20:30', sizeBytes: 665 * 1024, sha256: hash },
    { id: second, createdAt: '2026-12-29 05:39', sizeBytes: 572 * 1024, sha256: 'b'.repeat(64) },
]
const props = overrides => ({
    rows,
    busy: false,
    t: getMaintenanceText('ru-RU'),
    formatDate: value => String(value),
    download: () => { throw new Error('not expected to download while rendering') },
    ...overrides,
})
function markup(properties) {
    return renderToStaticMarkup(React.createElement(MantineProvider, null, React.createElement(BackupArchiveList, properties)))
}
function elementsOf(node, type) {
    if (Array.isArray(node)) return node.flatMap(item => elementsOf(item, type))
    if (!React.isValidElement(node)) return []
    return [...(node.type === type ? [node] : []), ...elementsOf(node.props.children, type)]
}

test('archive rows start independently collapsed with a compact native disclosure header', () => {
    const html = markup(props())
    const details = html.match(/<details\b[^>]*>/g) ?? []
    assert.equal(details.length, 2)
    assert(details.every(tag => !/\s(?:open|name)(?:\s|=|>)/.test(tag)))
    const summaries = [...html.matchAll(/<summary\b[^>]*>([\s\S]*?)<\/summary>/g)].map(match => match[1])
    assert.equal(summaries.length, 2)
    assert(summaries[0].includes('2026-12-29 20:30'))
    assert(summaries[0].includes('665.0 KiB'))
    assert(summaries[1].includes('2026-12-29 05:39'))
    assert(summaries[1].includes('572.0 KiB'))
    for (const summary of summaries) {
        assert(!summary.includes('.tar.gz'))
        assert(!summary.includes('SHA-256'))
        assert(!summary.includes('Скачать'))
    }
    const panels = [...html.matchAll(/<details\b[^>]*>[\s\S]*?<\/summary>([\s\S]*?)<\/details>/g)].map(match => match[1])
    assert.equal(panels.length, 2)
    assert(panels[0].includes(first) && panels[0].includes(hash))
    assert(panels[1].includes(second) && panels[1].includes('b'.repeat(64)))
    assert(panels.every(panel => panel.includes('Скачать')))
    assert(html.includes('aria-label='))
})

test('only valid managed archives can download; busy state disables the unchanged action', () => {
    const seen = []
    const properties = props({ rows: [rows[0], { id: '../etc/shadow', createdAt: '', sizeBytes: -1, sha256: 'invalid hash marker' }], download: id => seen.push(id) })
    const buttons = elementsOf(BackupArchiveList(properties), Button)
    assert.equal(buttons.length, 1)
    assert.equal(buttons[0].props.disabled, false)
    buttons[0].props.onClick()
    assert.deepEqual(seen, [first])
    const busyButtons = elementsOf(BackupArchiveList({ ...properties, busy: true }), Button)
    assert.equal(busyButtons.length, 1)
    assert.equal(busyButtons[0].props.disabled, true)
    const html = markup(properties)
    assert(!html.includes('../etc/shadow'))
    assert(!html.includes('invalid hash marker'))
    assert(html.includes(properties.t('noDownload')))
})
