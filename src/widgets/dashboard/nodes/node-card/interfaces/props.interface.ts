import { NodeWithResources } from '@shared/api/nodes-contract/node-resources'

export interface IProps {
    disableReordering?: boolean
    handleViewNode: (nodeUuid: string) => void
    index: number
    isDragOverlay?: boolean
    isMobile: boolean
    node: NodeWithResources
    integrationsNames: string[]
    pluginsName: string | undefined
}
