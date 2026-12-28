import { z } from 'zod'

export const newTemplateName = z.string().trim().min(2, 'Минимум 2 символа').max(255, 'Максимум 255 символов')
    .regex(/^[A-Za-z0-9_ -]+$/, 'Только латиница, цифры, пробелы, дефис и подчёркивание')
    .refine((value) => value !== 'Default', 'Имя Default зарезервировано')

export const newTemplateSchema = z.object({
    response: z.object({ uuid: z.uuid(), name: z.string(), templateType: z.literal('XRAY_JSON') })
})
export type CreatedTemplate = z.infer<typeof newTemplateSchema>['response']
export type TemplateJson = Record<string, unknown>

// Creation and copying use separate existing API methods. If copying fails, never
// silently delete the already-created template or retry the POST automatically.
export async function createBalancerTemplate(
    name: string, base: string | null,
    api: {
        read: (uuid: string) => Promise<TemplateJson>
        create: (name: string) => Promise<CreatedTemplate>
        copy: (uuid: string, content: TemplateJson) => Promise<void>
    }
): Promise<{ template: CreatedTemplate; copyFailed: boolean }> {
    const validName = newTemplateName.parse(name)
    const baseContent = base ? await api.read(base) : null
    const template = await api.create(validName)
    if (!baseContent) return { template, copyFailed: false }
    try {
        await api.copy(template.uuid, baseContent)
        return { template, copyFailed: false }
    } catch {
        return { template, copyFailed: true }
    }
}
