import catalog from './selfsteal_catalog.json'
import helperSource from './selfsteal_site.py?raw'

export const SELFSTEAL_CATALOG = catalog.items
export type SelfStealTemplate = (typeof SELFSTEAL_CATALOG)[number]
export const MAX_WEB_UPLOAD = 512 * 1024

export interface SelfStealTask {
    nodeUuid: string
    title: string
    command: string
}

const bytes = (value: string) => new TextEncoder().encode(value)
const b64 = (value: Uint8Array) => {
    let binary = ''
    for (let i = 0; i < value.length; i += 8192) {
        binary += String.fromCharCode(...value.subarray(i, i + 8192))
    }
    return btoa(binary).match(/.{1,76}/g)?.join('\n') ?? ''
}
const shellArg = (s: string) => "'" + s.replace(/'/g, "'\\''") + "'"

function writeFile(name: string, value: Uint8Array, marker: string) {
    return `base64 -d > ${shellArg(name)} <<'${marker}'\n${b64(value)}\n${marker}\n`
}

export function makeSelfStealCommand(
    action: 'apply' | 'rollback' | 'status' | 'upload',
    template?: SelfStealTemplate,
    upload?: {name: string; content: Uint8Array}
): string {
    if (action === 'apply' && !SELFSTEAL_CATALOG.some(i => i.id === template?.id)) {
        throw new Error('Unknown template')
    }
    if (action === 'upload' && (!upload || upload.content.length > MAX_WEB_UPLOAD ||
        !/\.(html?|zip)$/i.test(upload.name))) throw new Error('Invalid upload')
    const entry = SELFSTEAL_CATALOG.find(i => i.id === template?.id)
    const minimalCatalog = JSON.stringify({schema: 1, items: entry ? [entry] : []})
    const file = upload?.name.toLowerCase().endsWith('.zip') ? 'upload.zip' : 'upload.html'
    let script = "bash -s <<'RRP_SELFSTEAL_EOF'\nset -eu\nd=$(mktemp -d)\ntrap 'rm -rf -- \"$d\"' EXIT\ncd \"$d\"\n"
    script += writeFile('selfsteal_site.py', bytes(helperSource), 'RRP_HELPER_EOF')
    script += writeFile('selfsteal_catalog.json', bytes(minimalCatalog), 'RRP_CATALOG_EOF')
    if (action === 'upload' && upload) script += writeFile(file, upload.content, 'RRP_UPLOAD_EOF')
    const arg = action === 'apply' && entry ? ' ' + shellArg(entry.id) : action === 'upload' ? ' ' + shellArg(file) : ''
    return script + `python3 selfsteal_site.py ${action}${arg}\nRRP_SELFSTEAL_EOF\n`
}
