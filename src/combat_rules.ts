export function incomingDamage(damage: number, armor: number, guard: {facing:boolean; braced:boolean; parrying:boolean}) {
  if (!guard.facing || !guard.braced) return {amount:Math.round(damage*(1-armor)),response:'hit'} as const
  if (guard.parrying) return {amount:0,response:'parry'} as const
  return {amount:Math.round(damage*(1-armor)*.42),response:'block'} as const
}
