import { notifications } from '@mantine/notifications'
import { t } from 'i18next'

import {
    DeleteNaiveInstanceCommand,
    DeleteNaiveUserCommand,
    RestartNaiveCommand,
    UpdateNaiveCommand,
    UpsertNaiveInstanceCommand,
    UpsertNaiveUserCommand
} from '../../naive-contract'
import { createMutationHook } from '../../tsq-helpers'

export const useUpdateNaive = createMutationHook({
    endpoint: UpdateNaiveCommand.TSQ_url,
    bodySchema: UpdateNaiveCommand.RequestBodySchema,
    responseSchema: UpdateNaiveCommand.ResponseSchema,
    requestMethod: UpdateNaiveCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('naive.page.component.toast-success'),
                message: t('naive.page.component.toast-settings-saved'),
                color: 'teal'
            })
        },
        onError: (error) => {
            notifications.show({
                title: t('naive.page.component.toast-update-title'),
                message:
                    error instanceof Error
                        ? error.message
                        : t('naive.page.component.toast-request-failed'),
                color: 'red'
            })
        }
    }
})

export const useUpsertNaiveInstance = createMutationHook({
    endpoint: UpsertNaiveInstanceCommand.TSQ_url,
    bodySchema: UpsertNaiveInstanceCommand.RequestBodySchema,
    responseSchema: UpsertNaiveInstanceCommand.ResponseSchema,
    requestMethod: UpsertNaiveInstanceCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('naive.page.component.toast-success'),
                message: t('naive.page.component.toast-instance-saved'),
                color: 'teal'
            })
        }
    }
})

export const useDeleteNaiveInstance = createMutationHook({
    endpoint: DeleteNaiveInstanceCommand.TSQ_url,
    routeParamsSchema: DeleteNaiveInstanceCommand.RequestParamSchema,
    responseSchema: DeleteNaiveInstanceCommand.ResponseSchema,
    requestMethod: DeleteNaiveInstanceCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('naive.page.component.toast-success'),
                message: t('naive.page.component.toast-instance-removed'),
                color: 'teal'
            })
        }
    }
})

export const useUpsertNaiveUser = createMutationHook({
    endpoint: UpsertNaiveUserCommand.TSQ_url,
    bodySchema: UpsertNaiveUserCommand.RequestBodySchema,
    responseSchema: UpsertNaiveUserCommand.ResponseSchema,
    requestMethod: UpsertNaiveUserCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('naive.page.component.toast-success'),
                message: t('naive.page.component.toast-user-updated'),
                color: 'teal'
            })
        }
    }
})

export const useDeleteNaiveUser = createMutationHook({
    endpoint: DeleteNaiveUserCommand.TSQ_url,
    routeParamsSchema: DeleteNaiveUserCommand.RequestParamSchema,
    responseSchema: DeleteNaiveUserCommand.ResponseSchema,
    requestMethod: DeleteNaiveUserCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('naive.page.component.toast-success'),
                message: t('naive.page.component.toast-access-revoked'),
                color: 'teal'
            })
        }
    }
})

export const useRestartNaive = createMutationHook({
    endpoint: RestartNaiveCommand.TSQ_url,
    responseSchema: RestartNaiveCommand.ResponseSchema,
    requestMethod: RestartNaiveCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('naive.page.component.toast-success'),
                message: t('naive.page.component.toast-sidecars-reconciled'),
                color: 'teal'
            })
        },
        onError: (error) => {
            notifications.show({
                title: t('naive.page.component.toast-reconcile-title'),
                message:
                    error instanceof Error
                        ? error.message
                        : t('naive.page.component.toast-request-failed'),
                color: 'red'
            })
        }
    }
})
