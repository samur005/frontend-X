import { GetInternalSquadsCommand } from '@remnawave/backend-contract'

export interface IProps {
    hideEditButton?: boolean
    internalSquad:
        | (GetInternalSquadsCommand.Response['response']['internalSquads'][number] & {
              includeAwg?: boolean
              includeQwdtt?: boolean
          })
        | null
}
