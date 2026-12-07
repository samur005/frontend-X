import { GetInternalSquadsCommand } from '@remnawave/backend-contract'

export interface IProps {
    internalSquad:
        | (GetInternalSquadsCommand.Response['response']['internalSquads'][number] & {
              includeAnytls?: boolean
              includeAwg?: boolean
              includeMieru?: boolean
              includeOlcrtc?: boolean
              includeQwdtt?: boolean
          })
        | null
}
