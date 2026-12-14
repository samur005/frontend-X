import { notifications } from '@mantine/notifications'
import { t } from 'i18next'

import {
    DeleteAwgInstanceCommand,
    DeleteAwgUserCommand,
    GenerateAwgObfuscationCommand,
    RestartAwgCommand,
    UpdateAwgCommand,
    UpsertAwgInstanceCommand,
    UpsertAwgUserCommand
} from '../../awg-contract'
import { createMutationHook } from '../../tsq-helpers'

export const useUpdateAwg = createMutationHook({
    endpoint: UpdateAwgCommand.TSQ_url,
    bodySchema: UpdateAwgCommand.RequestBodySchema,
    responseSchema: UpdateAwgCommand.ResponseSchema,
    requestMethod: UpdateAwgCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('awg.page.component.toast-success'),
                message: t('awg.page.component.toast-settings-saved'),
                color: 'teal'
            })
        },
        onError: (error) => {
            notifications.show({
                title: t('awg.page.component.toast-update-title'),
                message:
                    error instanceof Error
                        ? error.message
                        : t('awg.page.component.toast-request-failed'),
                color: 'red'
            })
        }
    }
})

export const useUpsertAwgInstance = createMutationHook({
    endpoint: UpsertAwgInstanceCommand.TSQ_url,
    bodySchema: UpsertAwgInstanceCommand.RequestBodySchema,
    responseSchema: UpsertAwgInstanceCommand.ResponseSchema,
    requestMethod: UpsertAwgInstanceCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('awg.page.component.toast-success'),
                message: t('awg.page.component.toast-instance-saved'),
                color: 'teal'
            })
        },
        onError: (error) => {
            notifications.show({
                title: t('awg.page.component.toast-instance-title'),
                message:
                    error instanceof Error
                        ? error.message
                        : t('awg.page.component.toast-request-failed'),
                color: 'red'
            })
        }
    }
})

export const useDeleteAwgInstance = createMutationHook({
    endpoint: DeleteAwgInstanceCommand.TSQ_url,
    routeParamsSchema: DeleteAwgInstanceCommand.RequestParamSchema,
    responseSchema: DeleteAwgInstanceCommand.ResponseSchema,
    requestMethod: DeleteAwgInstanceCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('awg.page.component.toast-success'),
                message: t('awg.page.component.toast-instance-removed'),
                color: 'teal'
            })
        },
        onError: (error) => {
            notifications.show({
                title: t('awg.page.component.toast-instance-title'),
                message:
                    error instanceof Error
                        ? error.message
                        : t('awg.page.component.toast-request-failed'),
                color: 'red'
            })
        }
    }
})

export const useGenerateAwgObfuscation = createMutationHook({
    endpoint: GenerateAwgObfuscationCommand.TSQ_url,
    bodySchema: GenerateAwgObfuscationCommand.RequestBodySchema,
    responseSchema: GenerateAwgObfuscationCommand.ResponseSchema,
    requestMethod: GenerateAwgObfuscationCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onError: (error) => {
            notifications.show({
                title: t('awg.page.component.toast-generate-title'),
                message:
                    error instanceof Error
                        ? error.message
                        : t('awg.page.component.toast-request-failed'),
                color: 'red'
            })
        }
    }
})

export const useUpsertAwgUser = createMutationHook({
    endpoint: UpsertAwgUserCommand.TSQ_url,
    bodySchema: UpsertAwgUserCommand.RequestBodySchema,
    responseSchema: UpsertAwgUserCommand.ResponseSchema,
    requestMethod: UpsertAwgUserCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('awg.page.component.toast-success'),
                message: t('awg.page.component.toast-user-updated'),
                color: 'teal'
            })
        },
        onError: (error) => {
            notifications.show({
                title: t('awg.page.component.toast-update-user-title'),
                message:
                    error instanceof Error
                        ? error.message
                        : t('awg.page.component.toast-request-failed'),
                color: 'red'
            })
        }
    }
})

export const useDeleteAwgUser = createMutationHook({
    endpoint: DeleteAwgUserCommand.TSQ_url,
    routeParamsSchema: DeleteAwgUserCommand.RequestParamSchema,
    responseSchema: DeleteAwgUserCommand.ResponseSchema,
    requestMethod: DeleteAwgUserCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('awg.page.component.toast-success'),
                message: t('awg.page.component.toast-access-revoked'),
                color: 'teal'
            })
        },
        onError: (error) => {
            notifications.show({
                title: t('awg.page.component.toast-update-user-title'),
                message:
                    error instanceof Error
                        ? error.message
                        : t('awg.page.component.toast-request-failed'),
                color: 'red'
            })
        }
    }
})

export const useRestartAwg = createMutationHook({
    endpoint: RestartAwgCommand.TSQ_url,
    responseSchema: RestartAwgCommand.ResponseSchema,
    requestMethod: RestartAwgCommand.endpointDetails.REQUEST_METHOD,
    rMutationParams: {
        onSuccess: () => {
            notifications.show({
                title: t('awg.page.component.toast-success'),
                message: t('awg.page.component.toast-sidecars-reconciled'),
                color: 'teal'
            })
        },
        onError: (error) => {
            notifications.show({
                title: t('awg.page.component.toast-reconcile-title'),
                message:
                    error instanceof Error
                        ? error.message
                        : t('awg.page.component.toast-request-failed'),
                color: 'red'
            })
        }
    }
})
