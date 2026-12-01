import { notifications } from '@mantine/notifications'
import { t } from 'i18next'

import {
    CreateOlcrtcServerCommand,
    DeleteOlcrtcServerCommand,
    GenerateOlcrtcKeysCommand,
    GenerateOlcrtcRoomCommand,
    SyncOlcrtcCommand,
    UpdateOlcrtcCommand,
    UpdateOlcrtcServerCommand,
    UpdateOlcrtcUserCommand
} from '../../olcrtc-contract'
import { createMutationHook } from '../../tsq-helpers'

type TToastKey =
    | 'olcrtc.page.toast-keys-generated'
    | 'olcrtc.page.toast-keys-title'
    | 'olcrtc.page.toast-room-generated'
    | 'olcrtc.page.toast-room-title'
    | 'olcrtc.page.toast-server-removed'
    | 'olcrtc.page.toast-server-saved'
    | 'olcrtc.page.toast-server-title'
    | 'olcrtc.page.toast-settings-saved'
    | 'olcrtc.page.toast-settings-title'
    | 'olcrtc.page.toast-sync-title'
    | 'olcrtc.page.toast-synced'
    | 'olcrtc.page.toast-user-saved'

function notify(successKey: TToastKey, errorTitleKey: TToastKey) {
    return {
        onSuccess: () => {
            notifications.show({
                title: t('olcrtc.page.toast-success'),
                message: t(successKey),
                color: 'teal'
            })
        },
        onError: (error: unknown) => {
            notifications.show({
                title: t(errorTitleKey),
                message: error instanceof Error ? error.message : t('olcrtc.page.toast-failed'),
                color: 'red'
            })
        }
    }
}

export const useUpdateOlcrtc = createMutationHook({
    endpoint: UpdateOlcrtcCommand.TSQ_url,
    bodySchema: UpdateOlcrtcCommand.RequestBodySchema,
    responseSchema: UpdateOlcrtcCommand.ResponseSchema,
    requestMethod: UpdateOlcrtcCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: notify('olcrtc.page.toast-settings-saved', 'olcrtc.page.toast-settings-title')
})

export const useCreateOlcrtcServer = createMutationHook({
    endpoint: CreateOlcrtcServerCommand.TSQ_url,
    bodySchema: CreateOlcrtcServerCommand.RequestBodySchema,
    responseSchema: CreateOlcrtcServerCommand.ResponseSchema,
    requestMethod: CreateOlcrtcServerCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: notify('olcrtc.page.toast-server-saved', 'olcrtc.page.toast-server-title')
})

export const useUpdateOlcrtcServer = createMutationHook({
    endpoint: UpdateOlcrtcServerCommand.TSQ_url,
    routeParamsSchema: UpdateOlcrtcServerCommand.RequestParamSchema,
    bodySchema: UpdateOlcrtcServerCommand.RequestBodySchema,
    responseSchema: UpdateOlcrtcServerCommand.ResponseSchema,
    requestMethod: UpdateOlcrtcServerCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: notify('olcrtc.page.toast-server-saved', 'olcrtc.page.toast-server-title')
})

export const useDeleteOlcrtcServer = createMutationHook({
    endpoint: DeleteOlcrtcServerCommand.TSQ_url,
    routeParamsSchema: DeleteOlcrtcServerCommand.RequestParamSchema,
    responseSchema: DeleteOlcrtcServerCommand.ResponseSchema,
    requestMethod: DeleteOlcrtcServerCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: notify('olcrtc.page.toast-server-removed', 'olcrtc.page.toast-server-title')
})

export const useGenerateOlcrtcRoom = createMutationHook({
    endpoint: GenerateOlcrtcRoomCommand.TSQ_url,
    routeParamsSchema: GenerateOlcrtcRoomCommand.RequestParamSchema,
    bodySchema: GenerateOlcrtcRoomCommand.RequestBodySchema,
    responseSchema: GenerateOlcrtcRoomCommand.ResponseSchema,
    requestMethod: GenerateOlcrtcRoomCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: notify('olcrtc.page.toast-room-generated', 'olcrtc.page.toast-room-title')
})

export const useSyncOlcrtc = createMutationHook({
    endpoint: SyncOlcrtcCommand.TSQ_url,
    responseSchema: SyncOlcrtcCommand.ResponseSchema,
    requestMethod: SyncOlcrtcCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: notify('olcrtc.page.toast-synced', 'olcrtc.page.toast-sync-title')
})

export const useGenerateOlcrtcKeys = createMutationHook({
    endpoint: GenerateOlcrtcKeysCommand.TSQ_url,
    bodySchema: GenerateOlcrtcKeysCommand.RequestBodySchema,
    responseSchema: GenerateOlcrtcKeysCommand.ResponseSchema,
    requestMethod: GenerateOlcrtcKeysCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: notify('olcrtc.page.toast-keys-generated', 'olcrtc.page.toast-keys-title')
})

export const useUpdateOlcrtcUser = createMutationHook({
    endpoint: UpdateOlcrtcUserCommand.TSQ_url,
    routeParamsSchema: UpdateOlcrtcUserCommand.RequestParamSchema,
    bodySchema: UpdateOlcrtcUserCommand.RequestBodySchema,
    responseSchema: UpdateOlcrtcUserCommand.ResponseSchema,
    requestMethod: UpdateOlcrtcUserCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: notify('olcrtc.page.toast-user-saved', 'olcrtc.page.toast-keys-title')
})
