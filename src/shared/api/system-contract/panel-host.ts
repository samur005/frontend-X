import { GetStatsCommand } from '@remnawave/backend-contract'
import { z } from 'zod'

// Keep the dashboard working during a rolling upgrade or with upstream backend.
const panelHostSchema = z.object({
    label: z.string().optional(),
    os: z.string(),
    cpuModel: z.string().optional(),
    cpuSpeedMHz: z.number().int().positive().optional().catch(undefined),
    ram: z.object({ total: z.number(), used: z.number() }).nullish(),
    disk: z.object({ total: z.number(), used: z.number().optional() }).nullable(),
    swap: z.object({ total: z.number(), free: z.number() }).nullable()
})

export const panelSystemStatsResponseSchema = GetStatsCommand.ResponseSchema.extend({
    response: GetStatsCommand.ResponseSchema.shape.response.extend({
        panelHost: panelHostSchema.optional().catch(undefined)
    })
})

export type PanelSystemStats = z.infer<typeof panelSystemStatsResponseSchema>['response']
