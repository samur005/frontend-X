import { createQueryKeys } from '@lukemorales/query-key-factory'

import { sToMs } from '@shared/utils/time-utils'

import {
    GetAwgCommand,
    GetAwgNodeStatusCommand,
    GetAwgSubscriptionPreviewCommand,
    GetAwgUserLinkCommand,
    GetAwgUsersCommand
} from '../../awg-contract'
import { createGetQueryHook, errorHandler } from '../../tsq-helpers'

export const awgQueryKeys = createQueryKeys('awg', {
    getAwg: {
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

export const useGetAwg = createGetQueryHook({
    endpoint: GetAwgCommand.TSQ_url,
    responseSchema: GetAwgCommand.ResponseSchema,
    getQueryKey: () => awgQueryKeys.getAwg.queryKey,
    rQueryParams: {
        refetchOnMount: true,
        staleTime: sToMs(5)
    },
    errorHandler: (error) => errorHandler(error, 'Get AWG')
})

export const useGetAwgUsers = createGetQueryHook({
    endpoint: GetAwgUsersCommand.TSQ_url,
    responseSchema: GetAwgUsersCommand.ResponseSchema,
    getQueryKey: () => awgQueryKeys.getUsers.queryKey,
    rQueryParams: {
        refetchOnMount: true,
        staleTime: sToMs(5)
    },
    errorHandler: (error) => errorHandler(error, 'Get AWG users')
})

export const useGetAwgNodeStatus = createGetQueryHook({
    endpoint: GetAwgNodeStatusCommand.TSQ_url,
    responseSchema: GetAwgNodeStatusCommand.ResponseSchema,
    getQueryKey: () => awgQueryKeys.nodeStatus.queryKey,
    rQueryParams: {
        refetchOnMount: true,
        staleTime: sToMs(5)
    },
    errorHandler: (error) => errorHandler(error, 'Get AWG node status')
})

export const useGetAwgSubscriptionPreview = createGetQueryHook({
    endpoint: GetAwgSubscriptionPreviewCommand.TSQ_url,
    responseSchema: GetAwgSubscriptionPreviewCommand.ResponseSchema,
    getQueryKey: () => awgQueryKeys.subscriptionPreview.queryKey,
    rQueryParams: {
        refetchOnMount: false,
        staleTime: sToMs(15),
        enabled: false
    },
    errorHandler: (error) => errorHandler(error, 'Get AWG subscription preview')
})

export const useGetAwgUserLink = createGetQueryHook({
    endpoint: GetAwgUserLinkCommand.TSQ_url,
    responseSchema: GetAwgUserLinkCommand.ResponseSchema,
    routeParamsSchema: GetAwgUserLinkCommand.RequestParamSchema,
    getQueryKey: ({ route }) => awgQueryKeys.getUserLink(route!).queryKey,
    rQueryParams: {
        refetchOnMount: true,
        staleTime: 0,
        gcTime: 0
    },
    errorHandler: (error) => errorHandler(error, 'Get AWG user link')
})
