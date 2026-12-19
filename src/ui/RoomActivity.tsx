import { useRef } from 'react'
import { ShieldCheck, X, Check } from 'lucide-react'
import type { Activity } from '../net/protocol'

const actions = {
  state: 'Driver sent the result',
  warning: 'Navigator sent a warning',
  compare: 'Navigator started a comparison',
}
export function RoomActivity({ log }: { log: Activity }) {
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button
        className="auditButton"
        onClick={() => dialog.current?.showModal()}
        aria-label="Cedar room activity"
      >
        <ShieldCheck size={16} /> Cedar · {log.decisions.length}
      </button>
      <dialog ref={dialog} className="panel audit" aria-label="Cedar decisions">
        <div className="between">
          <label>AWS open source · Local relay</label>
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
          share a replay after the drive.
        </p>
        {log.decisions.map(({ action, phase, policy }, i) => (
          <div className="decision" key={i}>
            <div className="between">
              <b>{actions[action]}</b>
              <span>
                <Check size={14} /> Allow
              </span>
            </div>
            <div className="caption">
              {phase} · {policy}
            </div>
          </div>
        ))}
        <div className="caption">Cedar {log.version} · Recent approvals in this round</div>
      </dialog>
    </>
  )
}
