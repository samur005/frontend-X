import { GetBandwidthStatsCommand, GetRemnawaveHealthCommand } from '@remnawave/backend-contract'

import { PanelSystemStats } from '@shared/api/system-contract/panel-host'

export interface IProps {
    bandwidthStats: GetBandwidthStatsCommand.Response['response']
    remnawaveHealth: GetRemnawaveHealthCommand.Response['response']
    systemInfo: PanelSystemStats
    systemInfoStale: boolean
}
