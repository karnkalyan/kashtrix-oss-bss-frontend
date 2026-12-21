"use client"

import { useEffect, useState } from "react"
import { Visi, createVisi, useVisi, FIGURE_NAMES, type FigureName } from "visi-react"
import { Badge } from "@/components/ui/badge"

type VisiAgentStageProps = {
  agentName?: string
  department?: string
  isSending?: boolean
  isTyping?: boolean
  latestEventType?: string
  hasError?: boolean
}

export function VisiAgentStage({
  agentName = "AI Specialist",
  department,
  isSending = false,
  isTyping = false,
  latestEventType,
  hasError = false,
}: VisiAgentStageProps) {
  const [figure, setFigure] = useState<FigureName>("visitor")
  const [visi] = useState(() =>
    createVisi({
      figure: "visitor",
      restingMood: "calm",
    })
  )
  const visiState = useVisi(visi)

  useEffect(() => {
    visi.form("figure")
    if (hasError) {
      visi.idle()
      visi.feel("unsure", { hold: 3 })
      return
    }
    if (isSending) {
      if (latestEventType === "tool_running" || latestEventType === "device_testing") {
        visi.work()
        visi.feel("curious")
      } else if (latestEventType === "agent_responded" || latestEventType === "session_completed") {
        visi.speak()
        visi.feel("delighted", { hold: 2.5 })
      } else {
        visi.think()
        visi.feel("curious")
      }
      return
    }
    if (isTyping) {
      visi.listen()
      visi.feel("warm")
      return
    }
    if (latestEventType === "session_completed" || latestEventType === "agent_responded") {
      visi.speak()
      visi.feel("delighted", { hold: 2.5 })
      const timer = setTimeout(() => visi.idle(), 2200)
      return () => clearTimeout(timer)
    }
    visi.idle()
    visi.feel("calm")
  }, [visi, isSending, isTyping, latestEventType, hasError])

  const handleFigureCycle = () => {
    const idx = FIGURE_NAMES.indexOf(figure)
    const next = FIGURE_NAMES[(idx + 1) % FIGURE_NAMES.length]
    setFigure(next)
    visi.setFigure?.(next)
    visi.feel("delighted", { hold: 1.5 })
  }

  return (
    <div className="rounded-xl border bg-gradient-to-b from-muted/40 to-background p-3">
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Live Agent Presence
        </span>
        <Badge variant="outline" className="text-[10px] capitalize">
          {visiState.activity}
        </Badge>
      </div>
      <div
        onClick={handleFigureCycle}
        title="Click to switch character"
        className="mx-auto flex h-44 w-full cursor-pointer items-center justify-center overflow-hidden rounded-lg"
      >
        <Visi
          visi={visi}
          label={`${agentName} live avatar`}
          style={{ width: "100%", height: "100%" }}
        />
      </div>
      <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
        <span className="truncate font-medium text-foreground">{agentName}</span>
        {department && <span className="truncate">{department}</span>}
      </div>
    </div>
  )
}
