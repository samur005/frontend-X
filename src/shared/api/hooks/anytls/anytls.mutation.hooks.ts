import { notifications } from '@mantine/notifications'
import { t } from 'i18next'

import {
    DeleteAnytlsInstanceCommand,
    DeleteAnytlsUserCommand,
    RestartAnytlsCommand,
    UpdateAnytlsCommand,
    UpsertAnytlsInstanceCommand,
    UpsertAnytlsUserCommand
} from '../../anytls-contract'
import { createMutationHook } from '../../tsq-helpers'

export const useUpdateAnytls = createMutationHook({
    endpoint: UpdateAnytlsCommand.TSQ_url,
    bodySchema: UpdateAnytlsCommand.RequestBodySchema,
    responseSchema: UpdateAnytlsCommand.ResponseSchema,
    requestMethod: UpdateAnytlsCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('anytls.page.component.toast-success'),
                message: t('anytls.page.component.toast-settings-saved'),
                color: 'teal'
            })
        },
        onError: (error) => {
            notifications.show({
                title: t('anytls.page.component.toast-update-title'),
                message:
                    error instanceof Error
                        ? error.message
                        : t('anytls.page.component.toast-request-failed'),
                color: 'red'
            })
        }
    }
})

export const useUpsertAnytlsInstance = createMutationHook({
    endpoint: UpsertAnytlsInstanceCommand.TSQ_url,
    bodySchema: UpsertAnytlsInstanceCommand.RequestBodySchema,
    responseSchema: UpsertAnytlsInstanceCommand.ResponseSchema,
    requestMethod: UpsertAnytlsInstanceCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('anytls.page.component.toast-success'),
                message: t('anytls.page.component.toast-instance-saved'),
                color: 'teal'
            })
        },
        onError: (error) => {
            notifications.show({
                title: t('anytls.page.component.toast-instance-title'),
                message:
                    error instanceof Error
                        ? error.message
                        : t('anytls.page.component.toast-request-failed'),
                color: 'red'
            })
        }
    }
})

export const useDeleteAnytlsInstance = createMutationHook({
    endpoint: DeleteAnytlsInstanceCommand.TSQ_url,
    routeParamsSchema: DeleteAnytlsInstanceCommand.RequestParamSchema,
    responseSchema: DeleteAnytlsInstanceCommand.ResponseSchema,
    requestMethod: DeleteAnytlsInstanceCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('anytls.page.component.toast-success'),
                message: t('anytls.page.component.toast-instance-removed'),
                color: 'teal'
            })
        },
        onError: (error) => {
            notifications.show({
                title: t('anytls.page.component.toast-instance-title'),
                message:
                    error instanceof Error
                        ? error.message
                        : t('anytls.page.component.toast-request-failed'),
                color: 'red'
            })
        }
    }
})

export const useUpsertAnytlsUser = createMutationHook({
    endpoint: UpsertAnytlsUserCommand.TSQ_url,
    bodySchema: UpsertAnytlsUserCommand.RequestBodySchema,
    responseSchema: UpsertAnytlsUserCommand.ResponseSchema,
    requestMethod: UpsertAnytlsUserCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('anytls.page.component.toast-success'),
                message: t('anytls.page.component.toast-user-updated'),
                color: 'teal'
            })
        },
        onError: (error) => {
            notifications.show({
                title: t('anytls.page.component.toast-update-user-title'),
                message:
                    error instanceof Error
                        ? error.message
                        : t('anytls.page.component.toast-request-failed'),
                color: 'red'
            })
        }
    }
})

export const useDeleteAnytlsUser = createMutationHook({
    endpoint: DeleteAnytlsUserCommand.TSQ_url,
    routeParamsSchema: DeleteAnytlsUserCommand.RequestParamSchema,
    responseSchema: DeleteAnytlsUserCommand.ResponseSchema,
    requestMethod: DeleteAnytlsUserCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('anytls.page.component.toast-success'),
                message: t('anytls.page.component.toast-access-revoked'),
                color: 'teal'
            })
        },
        onError: (error) => {
            notifications.show({
                title: t('anytls.page.component.toast-update-user-title'),
                message:
                    error instanceof Error
                        ? error.message
                        : t('anytls.page.component.toast-request-failed'),
                color: 'red'
            })
        }
    }
})

export const useRestartAnytls = createMutationHook({
    endpoint: RestartAnytlsCommand.TSQ_url,
    responseSchema: RestartAnytlsCommand.ResponseSchema,
    requestMethod: RestartAnytlsCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('anytls.page.component.toast-success'),
                message: t('anytls.page.component.toast-sidecars-reconciled'),
                color: 'teal'
            })
        },
        onError: (error) => {
            notifications.show({
                title: t('anytls.page.component.toast-reconcile-title'),
                message:
                    error instanceof Error
                        ? error.message
                        : t('anytls.page.component.toast-request-failed'),
                color: 'red'
            })
        }
    }
})
