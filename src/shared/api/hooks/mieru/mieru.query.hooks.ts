import { createQueryKeys } from '@lukemorales/query-key-factory'

import { sToMs } from '@shared/utils/time-utils'

import {
    GetMieruCommand,
    GetMieruNodeStatusCommand,
    GetMieruSubscriptionPreviewCommand,
    GetMieruUserLinkCommand,
    GetMieruUsersCommand
} from '../../mieru-contract'
import { createGetQueryHook, errorHandler } from '../../tsq-helpers'

export const mieruQueryKeys = createQueryKeys('mieru', {
    getMieru: {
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

export const useGetMieru = createGetQueryHook({
    endpoint: GetMieruCommand.TSQ_url,
    responseSchema: GetMieruCommand.ResponseSchema,
    getQueryKey: () => mieruQueryKeys.getMieru.queryKey,
    rQueryParams: {
        refetchOnMount: true,
        staleTime: sToMs(5)
    },
    errorHandler: (error) => errorHandler(error, 'Get mieru')
})

export const useGetMieruUsers = createGetQueryHook({
    endpoint: GetMieruUsersCommand.TSQ_url,
    responseSchema: GetMieruUsersCommand.ResponseSchema,
    getQueryKey: () => mieruQueryKeys.getUsers.queryKey,
    rQueryParams: {
        refetchOnMount: true,
        staleTime: sToMs(5)
    },
    errorHandler: (error) => errorHandler(error, 'Get mieru users')
})

export const useGetMieruNodeStatus = createGetQueryHook({
    endpoint: GetMieruNodeStatusCommand.TSQ_url,
    responseSchema: GetMieruNodeStatusCommand.ResponseSchema,
    getQueryKey: () => mieruQueryKeys.nodeStatus.queryKey,
    rQueryParams: {
        refetchOnMount: true,
        staleTime: sToMs(5)
    },
    errorHandler: (error) => errorHandler(error, 'Get mieru node status')
})

export const useGetMieruSubscriptionPreview = createGetQueryHook({
    endpoint: GetMieruSubscriptionPreviewCommand.TSQ_url,
    responseSchema: GetMieruSubscriptionPreviewCommand.ResponseSchema,
    getQueryKey: () => mieruQueryKeys.subscriptionPreview.queryKey,
    rQueryParams: {
        refetchOnMount: false,
        staleTime: sToMs(15),
        enabled: false
    },
    errorHandler: (error) => errorHandler(error, 'Get mieru subscription preview')
})

export const useGetMieruUserLink = createGetQueryHook({
    endpoint: GetMieruUserLinkCommand.TSQ_url,
    responseSchema: GetMieruUserLinkCommand.ResponseSchema,
    routeParamsSchema: GetMieruUserLinkCommand.RequestParamSchema,
    getQueryKey: ({ route }) => mieruQueryKeys.getUserLink(route!).queryKey,
    rQueryParams: {
        refetchOnMount: true,
        staleTime: 0,
        gcTime: 0
    },
    errorHandler: (error) => errorHandler(error, 'Get mieru user link')
})
