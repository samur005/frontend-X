import { ROUTES } from '../../../shared/constants/routes.ts'
import { sections } from '../maintenance/maintenance.model.ts'

/** One destination for every existing maintenance section. Reuse its real controls and API. */
export const maintenanceDestinations = sections.map(section => ({
    section,
    href: `${ROUTES.DASHBOARD.TOOLS.ADVANCED_MAINTENANCE}?section=${section}`
}))

export const subscriptionDestinations = [
    { key: 'settings', href: ROUTES.DASHBOARD.MANAGEMENT.SUBSCRIPTION_SETTINGS },
    { key: 'rules', href: ROUTES.DASHBOARD.MANAGEMENT.RESPONSE_RULES },
    { key: 'templates', href: ROUTES.DASHBOARD.TEMPLATES.TEMPLATES_BY_TYPE.replace(':type', 'XRAY_JSON') },
    { key: 'page', href: ROUTES.DASHBOARD.SUBPAGE_CONFIGS.ROOT }
] as const

/** Do not silently substitute another node when the selected node disappears. */
export function selectedNodeUuid<T extends { uuid: string }>(nodes: T[] | undefined, requested: string | null) {
    return requested && nodes?.some(node => node.uuid === requested) ? requested : null
}
