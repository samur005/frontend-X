import { GetNodesCommand } from '@remnawave/backend-contract'
import { z } from 'zod'

const usageSchema = z
    .object({ total: z.number().int().nonnegative(), used: z.number().int().nonnegative() })
    .refine(({ used, total }) => used <= total)

const resourcesSchema = z.object({
    cpuSpeedMHz: z.number().int().positive().optional().catch(undefined),
    ram: usageSchema.optional().catch(undefined),
    disk: usageSchema.optional().catch(undefined),
    swap: usageSchema.optional().catch(undefined),
    osName: z.string().max(100).optional().catch(undefined)
})

const baseNodeSchema = GetNodesCommand.ResponseSchema.shape.response.element
const systemSchema = baseNodeSchema.shape.system.unwrap()
const nodeWithResourcesSchema = baseNodeSchema.extend({
    system: systemSchema
        .extend({
            stats: systemSchema.shape.stats.extend({
                resources: resourcesSchema.optional().catch(undefined)
            })
        })
        .nullable()
})

export const nodesWithResourcesResponseSchema = GetNodesCommand.ResponseSchema.extend({
    response: z.array(nodeWithResourcesSchema)
})

export type NodeWithResources = z.infer<typeof nodeWithResourcesSchema>
