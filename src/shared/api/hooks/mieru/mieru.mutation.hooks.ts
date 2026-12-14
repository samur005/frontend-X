import { notifications } from '@mantine/notifications'
import { t } from 'i18next'

import {
    DeleteMieruInstanceCommand,
    DeleteMieruUserCommand,
    RestartMieruCommand,
    UpdateMieruCommand,
    UpsertMieruInstanceCommand,
    UpsertMieruUserCommand
} from '../../mieru-contract'
import { createMutationHook } from '../../tsq-helpers'

export const useUpdateMieru = createMutationHook({
    endpoint: UpdateMieruCommand.TSQ_url,
    bodySchema: UpdateMieruCommand.RequestBodySchema,
    responseSchema: UpdateMieruCommand.ResponseSchema,
    requestMethod: UpdateMieruCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('mieru.page.component.toast-success'),
                message: t('mieru.page.component.toast-settings-saved'),
                color: 'teal'
            })
        },
        onError: (error) => {
            notifications.show({
                title: t('mieru.page.component.toast-update-title'),
                message:
                    error instanceof Error
                        ? error.message
                        : t('mieru.page.component.toast-request-failed'),
                color: 'red'
            })
        }
    }
})

export const useUpsertMieruInstance = createMutationHook({
    endpoint: UpsertMieruInstanceCommand.TSQ_url,
    bodySchema: UpsertMieruInstanceCommand.RequestBodySchema,
    responseSchema: UpsertMieruInstanceCommand.ResponseSchema,
    requestMethod: UpsertMieruInstanceCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('mieru.page.component.toast-success'),
                message: t('mieru.page.component.toast-instance-saved'),
                color: 'teal'
            })
        },
        onError: (error) => {
            notifications.show({
                title: t('mieru.page.component.toast-instance-title'),
                message:
                    error instanceof Error
                        ? error.message
                        : t('mieru.page.component.toast-request-failed'),
                color: 'red'
            })
        }
    }
})

export const useDeleteMieruInstance = createMutationHook({
    endpoint: DeleteMieruInstanceCommand.TSQ_url,
    routeParamsSchema: DeleteMieruInstanceCommand.RequestParamSchema,
    responseSchema: DeleteMieruInstanceCommand.ResponseSchema,
    requestMethod: DeleteMieruInstanceCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('mieru.page.component.toast-success'),
                message: t('mieru.page.component.toast-instance-removed'),
                color: 'teal'
            })
        },
        onError: (error) => {
            notifications.show({
                title: t('mieru.page.component.toast-instance-title'),
                message:
                    error instanceof Error
                        ? error.message
                        : t('mieru.page.component.toast-request-failed'),
                color: 'red'
            })
        }
    }
})

export const useUpsertMieruUser = createMutationHook({
    endpoint: UpsertMieruUserCommand.TSQ_url,
    bodySchema: UpsertMieruUserCommand.RequestBodySchema,
    responseSchema: UpsertMieruUserCommand.ResponseSchema,
    requestMethod: UpsertMieruUserCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('mieru.page.component.toast-success'),
                message: t('mieru.page.component.toast-user-updated'),
                color: 'teal'
            })
        },
        onError: (error) => {
            notifications.show({
                title: t('mieru.page.component.toast-update-user-title'),
                message:
                    error instanceof Error
                        ? error.message
                        : t('mieru.page.component.toast-request-failed'),
                color: 'red'
            })
        }
    }
})

export const useDeleteMieruUser = createMutationHook({
    endpoint: DeleteMieruUserCommand.TSQ_url,
    routeParamsSchema: DeleteMieruUserCommand.RequestParamSchema,
    responseSchema: DeleteMieruUserCommand.ResponseSchema,
    requestMethod: DeleteMieruUserCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('mieru.page.component.toast-success'),
                message: t('mieru.page.component.toast-access-revoked'),
                color: 'teal'
            })
        },
        onError: (error) => {
            notifications.show({
                title: t('mieru.page.component.toast-update-user-title'),
                message:
                    error instanceof Error
                        ? error.message
                        : t('mieru.page.component.toast-request-failed'),
                color: 'red'
            })
        }
    }
})

export const useRestartMieru = createMutationHook({
    endpoint: RestartMieruCommand.TSQ_url,
    responseSchema: RestartMieruCommand.ResponseSchema,
    requestMethod: RestartMieruCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('mieru.page.component.toast-success'),
                message: t('mieru.page.component.toast-sidecars-reconciled'),
                color: 'teal'
            })
        },
        onError: (error) => {
            notifications.show({
                title: t('mieru.page.component.toast-reconcile-title'),
                message:
                    error instanceof Error
                        ? error.message
                        : t('mieru.page.component.toast-request-failed'),
                color: 'red'
            })
        }
    }
})
