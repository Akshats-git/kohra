import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { cloudRoom } from '../net/useRoom'
import './architecture.css'

const edge = import.meta.env.VITE_SITE_DELIVERY === 'cloudfront'
const delivery = edge ? 'Amazon CloudFront' : 'API Gateway + Lambda'
const managed = import.meta.env.VITE_ROOM_AUTHORIZATION === 'verified'
const policyEngine = managed ? 'Amazon Verified Permissions' : 'Cedar inside Lambda'
type Box = { x: number; y: number; w?: number; title: string; note: string; tone?: string }
function Service({ x, y, w = 230, title, note, tone = '' }: Box) {
  return (
    <g className={'svc ' + tone} transform={`translate(${x} ${y})`}>
      <rect width={w} height="78" rx="12" />
      <text x="18" y="33" className="svcTitle">
        {title}
      </text>
      <text x="18" y="56" className="svcNote">
        {note}
      </text>
    </g>
  )
}
function Flow({
  d,
  label,
  at,
  tone = '',
  dashed = false,
}: {
  d: string
  label?: string
  at?: [number, number]
  tone?: string
  dashed?: boolean
}) {
  return (
    <g className={'flow ' + tone}>
      <path d={d} strokeDasharray={dashed ? '6 6' : undefined} markerEnd="url(#arrow)" />
      {label && at && (
        <text x={at[0]} y={at[1]} className="flowLabel">
          {label}
        </text>
      )}
    </g>
  )
}

/** The deployed stack, drawn with the game's palette. One CloudFormation template creates all of it. */
export function ArchitectureDiagram() {
  return (
    <svg
      viewBox="0 0 1200 650"
      className="architecture"
      role="img"
      aria-label={`${delivery} and S3 serve Kohra. API Gateway WebSockets deliver room messages to a Lambda relay. DynamoDB stores rooms and standings. ${policyEngine} evaluates the room policies. Lambda checks the physics and can ask Amazon Bedrock for one debrief line. CloudWatch collects metrics and logs.`}
    >
      <defs>
        <marker
          id="arrow"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M0 0L10 5L0 10Z" fill="context-stroke" />
        </marker>
        <pattern id="archGrid" width="30" height="30" patternUnits="userSpaceOnUse">
          <path d="M30 0H0V30" fill="none" stroke="#89aece" opacity=".07" />
        </pattern>
      </defs>
      <rect width="1200" height="650" rx="22" className="archBg" />
      <rect width="1200" height="650" rx="22" fill="url(#archGrid)" />
      <text x="40" y="56" className="archTitle">
        KOHRA ON AWS
      </text>
      <text x="42" y="82" className="archSub">
        ONE CLOUDFORMATION STACK · AP-SOUTH-1 (MUMBAI)
      </text>

      <g className="players" transform="translate(36 196)">
        <rect width="230" height="258" rx="16" />
        <text x="20" y="42" className="svcTitle">
          Driver
        </text>
        <text x="20" y="66" className="svcNote">
          laptop · 3D windshield
        </text>
        <path d="M20 92H210" className="divider" />
        <text x="20" y="132" className="svcTitle">
          Navigator
        </text>
        <text x="20" y="156" className="svcNote">
          any phone · forecast
        </text>
        <text x="20" y="178" className="svcNote">
          + four radio calls
        </text>
        <text x="20" y="230" className="svcNote dim">
          joins by QR, any network
        </text>
      </g>

      <Service x={326} y={110} w={244} title={delivery} note="HTTPS · game files" />
      <Service x={640} y={110} title="Amazon S3" note="private game bucket" />
      <Service x={326} y={286} w={244} title="API Gateway" note="WebSocket · rooms" tone="amber" />
      <Service x={640} y={286} title="AWS Lambda" note="room relay" tone="amber" />
      <Service
        x={950}
        y={216}
        w={224}
        title="Amazon DynamoDB"
        note="rooms · scores · TTL"
        tone="amber"
      />
      <Service
        x={950}
        y={340}
        w={224}
        title={managed ? 'Verified Permissions' : 'Cedar in Lambda'}
        note="5 Cedar policies"
        tone="teal"
      />
      <Service
        x={326}
        y={462}
        w={244}
        title="API Gateway"
        note="HTTP API · throttled"
        tone="coral"
      />
      <Service x={640} y={462} title="AWS Lambda" note="physics check · lesson" tone="coral" />
      <Service
        x={950}
        y={462}
        w={224}
        title="Amazon Bedrock"
        note="Nova Micro · 1 line"
        tone="coral"
      />

      <Flow d="M266 232C296 232 296 149 322 149" label="HTTPS" at={[270, 128]} />
      <Flow d="M570 149H636" label={edge ? 'OAC' : 'GetObject'} at={[576, 139]} />
      <Flow d="M266 325H322" tone="amber" />
      <Flow d="M322 343H270" tone="amber" />
      <Flow d="M570 325H636" label="$default" at={[574, 314]} tone="amber" />
      <Flow d="M870 314C912 314 912 255 946 255" label="rooms" at={[878, 246]} tone="amber" />
      <Flow d="M870 340C912 340 912 379 946 379" label="IsAuthorized" at={[846, 404]} tone="teal" />
      <Flow
        d="M266 420C296 420 296 501 322 501"
        label="debrief"
        at={[262, 556]}
        tone="coral"
        dashed
      />
      <Flow d="M570 501H636" tone="coral" />
      <Flow d="M870 501H946" label="Converse" at={[874, 490]} tone="coral" />

      <g className="svc watch" transform="translate(326 578)">
        <rect width="848" height="46" rx="12" />
        <text x="18" y="29" className="svcNote">
          AMAZON CLOUDWATCH · live dashboard · metrics · 7-day Lambda logs
        </text>
      </g>
    </svg>
  )
}

export function BuiltOnAws({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  const region = /execute-api\.([a-z0-9-]+)\./.exec(cloudRoom ?? '')?.[1]
  return (
    <dialog ref={dialog} className="panel aws" aria-label="Built on AWS" onClose={close}>
      <div className="between">
        <label>Under the hood</label>
        <button className="icon" aria-label="Close" onClick={() => dialog.current?.close()}>
          <X size={18} />
        </button>
      </div>
      <h2>Built on AWS</h2>
      <p>
        {cloudRoom
          ? `API Gateway sends room messages to Lambda. ${policyEngine} checks each player’s role. DynamoDB keeps the daily standings.`
          : 'This game runs locally. The relay checks each player’s role with Cedar from AWS. The AWS stack runs Cedar in Lambda or uses Amazon Verified Permissions.'}{' '}
        The simulation calculates the numbers. Bedrock can phrase the debrief.
      </p>
      <div className="archScroll">
        <ArchitectureDiagram />
      </div>
      <p className="caption session">
        {cloudRoom
          ? `This session · rooms on AWS Lambda in ${region ?? 'the cloud'} · ${policyEngine}`
          : 'This session · local relay · same Cedar policies in the WebAssembly engine'}
      </p>
    </dialog>
  )
}
