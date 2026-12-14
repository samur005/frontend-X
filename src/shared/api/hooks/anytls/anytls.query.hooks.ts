import { createQueryKeys } from '@lukemorales/query-key-factory'

import { sToMs } from '@shared/utils/time-utils'

import {
    GetAnytlsCommand,
    GetAnytlsNodeStatusCommand,
    GetAnytlsSubscriptionPreviewCommand,
    GetAnytlsUserLinkCommand,
    GetAnytlsUsersCommand
} from '../../anytls-contract'
import { createGetQueryHook, errorHandler } from '../../tsq-helpers'

export const anytlsQueryKeys = createQueryKeys('anytls', {
    getAnytls: {
        queryKey: null
    },
    getUsers: {
        queryKey: null
    },
    nodeStatus: {
        queryKey: null
    },
    subscriptionPreview: {
        queryKey: null
    },
    getUserLink: (route: { userId: string }) => ({
        queryKey: [route]
    })
})

export const useGetAnytls = createGetQueryHook({
    endpoint: GetAnytlsCommand.TSQ_url,
    responseSchema: GetAnytlsCommand.ResponseSchema,
    getQueryKey: () => anytlsQueryKeys.getAnytls.queryKey,
    rQueryParams: {
        refetchOnMount: true,
        staleTime: sToMs(5)
    },
    errorHandler: (error) => errorHandler(error, 'Get AnyTLS')
})

export const useGetAnytlsUsers = createGetQueryHook({
    endpoint: GetAnytlsUsersCommand.TSQ_url,
    responseSchema: GetAnytlsUsersCommand.ResponseSchema,
    getQueryKey: () => anytlsQueryKeys.getUsers.queryKey,
    rQueryParams: {
        refetchOnMount: true,
        staleTime: sToMs(5)
    },
    errorHandler: (error) => errorHandler(error, 'Get AnyTLS users')
})

export const useGetAnytlsNodeStatus = createGetQueryHook({
    endpoint: GetAnytlsNodeStatusCommand.TSQ_url,
    responseSchema: GetAnytlsNodeStatusCommand.ResponseSchema,
    getQueryKey: () => anytlsQueryKeys.nodeStatus.queryKey,
    rQueryParams: {
        refetchOnMount: true,
        staleTime: sToMs(5)
    },
    errorHandler: (error) => errorHandler(error, 'Get AnyTLS node status')
})

export const useGetAnytlsSubscriptionPreview = createGetQueryHook({
    endpoint: GetAnytlsSubscriptionPreviewCommand.TSQ_url,
    responseSchema: GetAnytlsSubscriptionPreviewCommand.ResponseSchema,
    getQueryKey: () => anytlsQueryKeys.subscriptionPreview.queryKey,
    rQueryParams: {
        refetchOnMount: false,
        staleTime: sToMs(15),
        enabled: false
    },
    errorHandler: (error) => errorHandler(error, 'Get AnyTLS subscription preview')
})

export const useGetAnytlsUserLink = createGetQueryHook({
    endpoint: GetAnytlsUserLinkCommand.TSQ_url,
    responseSchema: GetAnytlsUserLinkCommand.ResponseSchema,
    routeParamsSchema: GetAnytlsUserLinkCommand.RequestParamSchema,
    getQueryKey: ({ route }) => anytlsQueryKeys.getUserLink(route!).queryKey,
    rQueryParams: {
        refetchOnMount: true,
        staleTime: 0,
        gcTime: 0
    },
    errorHandler: (error) => errorHandler(error, 'Get AnyTLS user link')
})
