interface ITlsFilePair {
    certificateFile: string
    keyFile: string
}

interface IProfileTlsFilePair extends ITlsFilePair {
    label: string
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined
}

function absolutePath(value: unknown): string | undefined {
    if (typeof value !== 'string') return undefined
    const path = value.trim()
    return path.startsWith('/') && !/[\r\n\0]/.test(path) ? path : undefined
}

export function getProfileTlsFilePairs(config: unknown): IProfileTlsFilePair[] {
    const inbounds = asRecord(config)?.inbounds
    if (!Array.isArray(inbounds)) return []

    const matches = new Map<string, IProfileTlsFilePair>()
    for (const item of inbounds) {
        const inbound = asRecord(item)
        const stream = asRecord(inbound?.streamSettings)
        const tls = asRecord(stream?.tlsSettings)
        if (!Array.isArray(tls?.certificates)) continue

        for (const item of tls.certificates) {
            const cert = asRecord(item)
            const certificateFile = absolutePath(cert?.certificateFile)
            const keyFile = absolutePath(cert?.keyFile)
            if (!certificateFile || !keyFile) continue

            const id = JSON.stringify([certificateFile, keyFile])
            if (matches.has(id)) continue

            const tag = typeof inbound?.tag === 'string' ? inbound.tag.trim() : ''
            const sni = typeof tls.serverName === 'string' ? tls.serverName.trim() : ''
            const label = [tag, sni, certificateFile].filter(Boolean).join(' · ')
            matches.set(id, { certificateFile, keyFile, label })
        }
    }

    return [...matches.values()]
}

export function getLetsEncryptFilePair(serverName: string): ITlsFilePair {
    const name = serverName.trim().replace(/\.$/, '').toLowerCase()
    const labels = name.split('.')
    const isDomain =
        name.length <= 253 &&
        labels.length > 1 &&
        /[a-z]/.test(labels.at(-1) ?? '') &&
        labels.every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
    const directory = `/etc/letsencrypt/live/${isDomain ? name : 'example.com'}`

    return {
        certificateFile: `${directory}/fullchain.pem`,
        keyFile: `${directory}/privkey.pem`
    }
}
