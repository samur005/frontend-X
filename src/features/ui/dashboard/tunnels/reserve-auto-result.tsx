import { Alert, Stack, Text } from '@mantine/core'
import { reserveAutoAttempt } from './tunnels.model'

export function ReserveAutoResult({value,tr}:{value:unknown;tr:(r:string,e:string)=>string}){
    const a=reserveAutoAttempt(value)
    if(!a)return null
    const label=a.status==='enabled'?tr('включён автоматически','enabled automatically'):a.status==='already_enabled'?tr('уже был включён','was already enabled'):a.status==='intervention_required'?tr('требуется вмешательство','intervention required'):tr('ошибка автовключения','auto-enable failed')
    return <Alert color={a.status==='enabled'||a.status==='already_enabled'?'teal':a.status==='intervention_required'?'orange':'red'}><Stack gap={2}><Text size="sm">{tr('Резервный туннель (авто): ','Reserve tunnel (auto): ')}{label}</Text>{a.reasons.map((m,i)=><Text key={i} size="xs">{m}</Text>)}</Stack></Alert>
}
