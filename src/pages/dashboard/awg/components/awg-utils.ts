export function formatBytes(value: number): string {
    if (!value) {
        return '0 B'
    }
    const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB']
    let size = value
    let unit = 0
    while (size >= 1024 && unit < units.length - 1) {
        size /= 1024
        unit += 1
    }
    return `${size.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`
}

export { downloadTextFile } from '@shared/utils/download-text-file'
