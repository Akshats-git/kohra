import { useEffect, useRef, useState } from 'react'
import { ShieldCheck, ShieldX, X, Check, Ban, FlaskConical } from 'lucide-react'
import type { Activity, RoomDecision } from '../net/protocol'

const allowed = {
  state: 'Driver published the result',
  warning: 'Navigator sent a warning',
  compare: 'Navigator started a comparison',
}
const refused = {
  state: 'Navigator tried to publish a result',
  warning: 'Navigator warned after the truck appeared',
  compare: 'Driver tried to start the comparison',
}
function describe({ action, seat, phase, allowed: ok }: RoomDecision) {
  if (action === 'predict')
    return (
      (seat === 'driver' ? 'Driver' : 'Navigator') +
      (ok ? ' locked a prediction' : ' prediction refused')
    )
  if (ok) return allowed[action]
  if (action === 'warning' && seat === 'driver') return 'Driver tried to send a warning'
  if (action === 'warning' && phase !== 'drive') return 'Navigator warned outside the drive'
  if (action === 'state' && seat === 'driver') return 'Driver result refused'
  return refused[action]
}

export function RoomActivity({
  log,
  role,
  probe,
}: {
  log: Activity
  role: 'driver' | 'guide' | null
  probe: () => boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [pending, setPending] = useState(false)
  const denied = log.decisions.some(
    (d) => !d.allowed && d.seat === role && d.action === (role === 'guide' ? 'state' : 'compare'),
  )
  useEffect(() => {
    if (!pending || denied) return
    const timeout = window.setTimeout(() => setPending(false), 5000)
    return () => window.clearTimeout(timeout)
  }, [pending, denied])
  const denials = log.decisions.filter((d) => !d.allowed).length
  return (
    <>
      <button
        className={'auditButton' + (denials ? ' refused' : '')}
        onClick={() => dialog.current?.showModal()}
        aria-label="Cedar room activity"
      >
        <ShieldCheck size={16} /> Cedar · {log.decisions.length}
      </button>
      <dialog ref={dialog} className="panel audit" aria-label="Cedar decisions">
        <div className="between">
          <label>{log.where}</label>
          <button
            className="icon"
            aria-label="Close activity"
            onClick={() => dialog.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        <h2>Cedar decisions</h2>
        <p>
          Only the driver can publish a run. The navigator can warn before the truck appears and
          share a replay after the drive. Anything else is denied by default.
        </p>
        <div className="decisions" role="log" aria-live="polite">
          {log.decisions.map((d, i) => (
            <div className={'decision' + (d.allowed ? '' : ' denied')} key={i}>
              <div className="between">
                <b>{describe(d)}</b>
                <span>
                  {d.allowed ? <Check size={14} /> : <Ban size={14} />}
                  {d.allowed ? 'Allow' : 'Deny'}
                </span>
              </div>
              <div className="caption">
                {d.phase} · {d.allowed ? d.policy : 'no permit matched'} · {d.ms} ms
              </div>
            </div>
          ))}
        </div>
        {role && (
          <button
            className="probe"
            disabled={pending || denied}
            onClick={() => setPending(probe())}
            aria-describedby="probe-note"
          >
            {denied ? <ShieldX size={17} /> : <FlaskConical size={17} />}
            {denied
              ? 'Request refused by Cedar'
              : pending
                ? 'Waiting for Cedar…'
                : role === 'guide'
                  ? 'Try to publish the driver’s result'
                  : 'Try to start the navigator’s comparison'}
          </button>
        )}
        <div className="caption" id="probe-note">
          {log.engine} · Recent decisions in this round
        </div>
      </dialog>
    </>
  )
}
