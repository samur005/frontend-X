import { NodePluginEditorSchema } from '@remnawave/node-plugins'

export const pluginSectionKeys = ['torrentBlocker', 'ingressFilter', 'egressFilter'] as const
export type PluginSectionKey = (typeof pluginSectionKeys)[number]

type NodeAssignment = { activePluginUuid: null | string; name: string; uuid: string }

function isObject(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function samePluginConfig(first: unknown, second: unknown): boolean {
    if (first === second) return true
    if (Array.isArray(first) && Array.isArray(second)) {
        return (
            first.length === second.length &&
            first.every((value, index) => samePluginConfig(value, second[index]))
        )
    }
    if (isObject(first) && isObject(second)) {
        return (
            Object.keys(first).length === Object.keys(second).length &&
            Object.keys(first).every(
                (key) => Object.hasOwn(second, key) && samePluginConfig(first[key], second[key])
            )
        )
    }
    return false
}

/** Refuse quick edits if a newer server's config cannot be preserved by this editor schema. */
export function isEditablePluginConfig(config: unknown): boolean {
    const parsed = NodePluginEditorSchema.safeParse(config)
    return parsed.success && samePluginConfig(config, parsed.data)
}

export function getPluginSection(config: unknown, key: PluginSectionKey) {
    if (!isObject(config)) return
    const section = config[key]
    return isObject(section) ? section : undefined
}

export function canEnablePluginSection(config: unknown, key: PluginSectionKey): boolean {
    const section = getPluginSection(config, key)
    if (key === 'torrentBlocker')
        return section === undefined || typeof section.blockDuration === 'number'
    const hasIps = Array.isArray(section?.blockedIps) && section.blockedIps.length > 0
    return (
        hasIps ||
        (key === 'egressFilter' &&
            Array.isArray(section?.blockedPorts) &&
            section.blockedPorts.length > 0)
    )
}

export function setPluginSectionEnabled(config: unknown, key: PluginSectionKey, enabled: boolean) {
    if (!isObject(config) || !isEditablePluginConfig(config))
        throw new Error('Unsupported plugin configuration')
    const section = getPluginSection(config, key)
    if (enabled && !canEnablePluginSection(config, key))
        throw new Error('Configure rules before enabling this filter')
    if (!section && !enabled) return config

    const next = {
        ...config,
        [key]: {
            ...(section ?? { blockDuration: 3600, ignoreLists: { ip: [], userId: [] } }),
            enabled
        }
    }

    if (!isEditablePluginConfig(next)) throw new Error('Invalid plugin configuration')
    return next
}

export function getAssignedNodes(nodes: readonly NodeAssignment[], pluginUuid: string) {
    return nodes
        .filter((node) => node.activePluginUuid === pluginUuid)
        .map(({ name, uuid }) => ({ name, uuid }))
        .sort((a, b) => a.uuid.localeCompare(b.uuid))
}
