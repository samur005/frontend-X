import {
    CreateInternalSquadCommand as OfficialCreateInternalSquadCommand,
    GetInternalSquadCommand as OfficialGetInternalSquadCommand,
    GetInternalSquadsCommand as OfficialGetInternalSquadsCommand,
    UpdateInternalSquadCommand as OfficialUpdateInternalSquadCommand
} from '@remnawave/backend-contract'
import { z } from 'zod'

// Remnawave-X: squad flags for the qWDTT, AWG, olcRTC, AnyTLS, naive and mieru sidecars (not Xray inbounds).
const includeQwdttRequest = {
    includeQwdtt: z.boolean().optional(),
    includeAwg: z.boolean().optional(),
    includeOlcrtc: z.boolean().optional(),
    includeAnytls: z.boolean().optional(),
    includeNaive: z.boolean().optional(),
    includeMieru: z.boolean().optional()
}

const includeQwdttResponse = {
    includeQwdtt: z.boolean().default(false),
    includeAwg: z.boolean().default(false),
    includeOlcrtc: z.boolean().default(false),
    includeAnytls: z.boolean().default(false),
    includeNaive: z.boolean().default(false),
    includeMieru: z.boolean().default(false)
}

export const CreateInternalSquadRequestBodySchema =
    OfficialCreateInternalSquadCommand.RequestBodySchema.extend(includeQwdttRequest)

export const UpdateInternalSquadRequestBodySchema =
    OfficialUpdateInternalSquadCommand.RequestBodySchema.extend(includeQwdttRequest)

export const InternalSquadResponseItemSchema =
    OfficialGetInternalSquadCommand.ResponseSchema.shape.response.extend(includeQwdttResponse)

export const GetInternalSquadResponseSchema = OfficialGetInternalSquadCommand.ResponseSchema.extend(
    {
        response: InternalSquadResponseItemSchema
    }
)

export const GetInternalSquadsResponseSchema =
    OfficialGetInternalSquadsCommand.ResponseSchema.extend({
        response: OfficialGetInternalSquadsCommand.ResponseSchema.shape.response.extend({
            internalSquads: z.array(InternalSquadResponseItemSchema)
        })
    })

export const CreateInternalSquadResponseSchema =
    OfficialCreateInternalSquadCommand.ResponseSchema.extend({
        response: InternalSquadResponseItemSchema
    })

export const UpdateInternalSquadResponseSchema =
    OfficialUpdateInternalSquadCommand.ResponseSchema.extend({
        response: InternalSquadResponseItemSchema
    })

export type CreateInternalSquadRequestBody = z.infer<typeof CreateInternalSquadRequestBodySchema>
export type UpdateInternalSquadRequestBody = z.infer<typeof UpdateInternalSquadRequestBodySchema>
export type InternalSquadResponseItem = z.infer<typeof InternalSquadResponseItemSchema>
