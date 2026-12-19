// The single source of the room's Cedar policies. The local relay evaluates them
// with the Cedar WebAssembly engine; the AWS stack stores the same statements in
// Amazon Verified Permissions (tests/template.test.ts keeps both in sync).
export const policies = {
  'radio-check': `permit(principal, action == Action::"check", resource)
  when { principal == resource.guide && context.phase == "menu" };`,
  'driver-telemetry': `permit(principal, action == Action::"state", resource)
  when { principal == resource.driver };`,
  'early-warning': `permit(principal, action == Action::"warning", resource)
  when { principal == resource.guide && context.phase == "drive" && !context.seen };`,
  'post-drive-comparison': `permit(principal, action == Action::"compare", resource)
  when { principal == resource.guide && context.phase == "result" };`,
  'blind-prediction': `permit(principal, action == Action::"predict", resource)
  when { context.phase == "result" && (principal == resource.driver || principal == resource.guide) };`,
} as const

export type PolicyName = keyof typeof policies
export type Action = 'state' | 'warning' | 'compare' | 'check' | 'predict'
export type Members = { driver: string; guide?: string }
export type AuthContext = { phase: import('../src/net/protocol.ts').Phase; seen: boolean }
