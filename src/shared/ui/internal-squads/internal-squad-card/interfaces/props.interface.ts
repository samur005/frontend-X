import { GetInternalSquadsCommand } from '@remnawave/backend-contract'

export interface IProps {
    internalSquad:
        | (GetInternalSquadsCommand.Response['response']['internalSquads'][number] & {
              includeAwg?: boolean
              includeQwdtt?: boolean
          })
        | null
}
