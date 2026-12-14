import { createQueryKeys } from '@lukemorales/query-key-factory'

import { sToMs } from '@shared/utils/time-utils'

import {
    GetNaiveCommand,
    GetNaiveNodeStatusCommand,
    GetNaiveUserLinkCommand,
    GetNaiveUsersCommand
} from '../../naive-contract'
import { createGetQueryHook, errorHandler } from '../../tsq-helpers'

export const naiveQueryKeys = createQueryKeys('naive', {
    getNaive: {
        queryKey: null
    },
    getUsers: {
        queryKey: null
    },
    nodeStatus: {
        queryKey: null
    },
    getUserLink: (route: { userId: string }) => ({
        queryKey: [route]
    })
})

export const useGetNaive = createGetQueryHook({
    endpoint: GetNaiveCommand.TSQ_url,
    responseSchema: GetNaiveCommand.ResponseSchema,
    getQueryKey: () => naiveQueryKeys.getNaive.queryKey,
    rQueryParams: {
        refetchOnMount: true,
        staleTime: sToMs(5)
    },
    errorHandler: (error) => errorHandler(error, 'Get naive')
})

export const useGetNaiveUsers = createGetQueryHook({
    endpoint: GetNaiveUsersCommand.TSQ_url,
    responseSchema: GetNaiveUsersCommand.ResponseSchema,
    getQueryKey: () => naiveQueryKeys.getUsers.queryKey,
    rQueryParams: {
        refetchOnMount: true,
        staleTime: sToMs(5)
    },
    errorHandler: (error) => errorHandler(error, 'Get naive users')
})

export const useGetNaiveNodeStatus = createGetQueryHook({
    endpoint: GetNaiveNodeStatusCommand.TSQ_url,
    responseSchema: GetNaiveNodeStatusCommand.ResponseSchema,
    getQueryKey: () => naiveQueryKeys.nodeStatus.queryKey,
    rQueryParams: {
        refetchOnMount: true,
        staleTime: sToMs(5)
    },
    errorHandler: (error) => errorHandler(error, 'Get naive node status')
})

export const useGetNaiveUserLink = createGetQueryHook({
    endpoint: GetNaiveUserLinkCommand.TSQ_url,
    responseSchema: GetNaiveUserLinkCommand.ResponseSchema,
    routeParamsSchema: GetNaiveUserLinkCommand.RequestParamSchema,
    getQueryKey: ({ route }) => naiveQueryKeys.getUserLink(route!).queryKey,
    rQueryParams: {
        refetchOnMount: true,
        staleTime: 0,
        gcTime: 0
    },
    errorHandler: (error) => errorHandler(error, 'Get naive user link')
})
