import { GetInternalSquadsCommand } from '@remnawave/backend-contract'

export interface IProps {
    hideEditButton?: boolean
    internalSquad:
        | (GetInternalSquadsCommand.Response['response']['internalSquads'][number] & {
              includeAnytls?: boolean
              includeAwg?: boolean
              includeMieru?: boolean
              includeNaive?: boolean
              includeOlcrtc?: boolean
              includeQwdtt?: boolean
          })
        | null
}
