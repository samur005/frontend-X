import { createQueryKeys } from '@lukemorales/query-key-factory'

import { sToMs } from '@shared/utils/time-utils'

import {
    GetOlcrtcCommand,
    GetOlcrtcServerStatusCommand,
    GetOlcrtcUserLinksCommand,
    GetOlcrtcUsersCommand
} from '../../olcrtc-contract'
import { createGetQueryHook, errorHandler } from '../../tsq-helpers'

export const olcrtcQueryKeys = createQueryKeys('olcrtc', {
    getOlcrtc: {
        queryKey: null
    },
    getUsers: (query: GetOlcrtcUsersCommand.RequestQuery) => ({
        queryKey: [query]
    }),
    serverStatus: (route: { uuid: string }) => ({
        queryKey: [route]
    }),
    getUserLinks: (route: { userId: string }) => ({
        queryKey: [route]
    })
})

export const useGetOlcrtc = createGetQueryHook({
    endpoint: GetOlcrtcCommand.TSQ_url,
    responseSchema: GetOlcrtcCommand.ResponseSchema,
    getQueryKey: () => olcrtcQueryKeys.getOlcrtc.queryKey,
    rQueryParams: {
        refetchOnMount: true,
        staleTime: sToMs(5)
    },
    errorHandler: (error) => errorHandler(error, 'Get olcRTC')
})

export const useGetOlcrtcUsers = createGetQueryHook({
    endpoint: GetOlcrtcUsersCommand.TSQ_url,
    responseSchema: GetOlcrtcUsersCommand.ResponseSchema,
    requestQuerySchema: GetOlcrtcUsersCommand.RequestQuerySchema,
    getQueryKey: ({ query }) => olcrtcQueryKeys.getUsers(query ?? {}).queryKey,
    rQueryParams: {
        refetchOnMount: true,
        staleTime: sToMs(5),
        placeholderData: (previous: unknown) => previous
    },
    errorHandler: (error) => errorHandler(error, 'Get olcRTC users')
})

export const useGetOlcrtcServerStatus = createGetQueryHook({
    endpoint: GetOlcrtcServerStatusCommand.TSQ_url,
    responseSchema: GetOlcrtcServerStatusCommand.ResponseSchema,
    routeParamsSchema: GetOlcrtcServerStatusCommand.RequestParamSchema,
    getQueryKey: ({ route }) => olcrtcQueryKeys.serverStatus(route!).queryKey,
    rQueryParams: {
        refetchOnMount: true,
        staleTime: sToMs(10),
        refetchInterval: sToMs(30)
    },
    errorHandler: (error) => errorHandler(error, 'Get olcRTC status')
})

export const useGetOlcrtcUserLinks = createGetQueryHook({
    endpoint: GetOlcrtcUserLinksCommand.TSQ_url,
    responseSchema: GetOlcrtcUserLinksCommand.ResponseSchema,
    routeParamsSchema: GetOlcrtcUserLinksCommand.RequestParamSchema,
    getQueryKey: ({ route }) => olcrtcQueryKeys.getUserLinks(route!).queryKey,
    rQueryParams: {
        refetchOnMount: true,
        staleTime: 0,
        gcTime: 0
    },
    errorHandler: (error) => errorHandler(error, 'Get olcRTC user links')
})
