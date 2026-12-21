import { useCallback, useEffect, useRef, useState } from "react"
import { apiRequest } from "@/lib/api"

export type UsernameCheckType = "radius" | "portal"

export interface UsernameAvailabilityState {
  checking: boolean
  available?: boolean
  isCurrent?: boolean
  message?: string
}

export interface CheckUsernameOptions {
  type: UsernameCheckType
  excludeCustomerId?: number | string | null
  excludeConnectionUserId?: number | string | null
  localError?: string
  emptyMessage?: string
  immediate?: boolean
}

export function getUsernameStatusClassName(status?: UsernameAvailabilityState): string {
  if (!status) return "text-muted-foreground"
  if (status.checking || status.available === undefined) return "text-muted-foreground"
  return status.available ? "text-emerald-600" : "text-red-600"
}

export function useUsernameAvailability(debounceMs = 280) {
  const [statuses, setStatuses] = useState<Record<string, UsernameAvailabilityState>>({})
  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({})
  const seqRef = useRef<Record<string, number>>({})

  useEffect(() => {
    return () => {
      Object.values(timersRef.current).forEach((timer) => clearTimeout(timer))
    }
  }, [])

  const clearStatus = useCallback((key: string) => {
    if (timersRef.current[key]) {
      clearTimeout(timersRef.current[key])
      delete timersRef.current[key]
    }
    seqRef.current[key] = (seqRef.current[key] || 0) + 1
    setStatuses((prev) => {
      if (!(key in prev)) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }, [])

  const checkUsername = useCallback(
    (key: string, value: string, options: CheckUsernameOptions) => {
      if (timersRef.current[key]) {
        clearTimeout(timersRef.current[key])
        delete timersRef.current[key]
      }

      const trimmed = value.trim()
      const nextSeq = (seqRef.current[key] || 0) + 1
      seqRef.current[key] = nextSeq

      if (!trimmed) {
        setStatuses((prev) => ({
          ...prev,
          [key]: options.emptyMessage
            ? { checking: false, available: undefined, message: options.emptyMessage }
            : { checking: false },
        }))
        return
      }

      if (options.localError) {
        setStatuses((prev) => ({
          ...prev,
          [key]: { checking: false, available: false, message: options.localError },
        }))
        return
      }

      setStatuses((prev) => ({
        ...prev,
        [key]: { checking: true, message: "Checking availability..." },
      }))

      const runLookup = async () => {
        try {
          const params = new URLSearchParams({
            username: trimmed,
            type: options.type,
          })
          if (options.excludeCustomerId) {
            params.set("excludeCustomerId", String(options.excludeCustomerId))
          }
          if (options.excludeConnectionUserId) {
            params.set("excludeConnectionUserId", String(options.excludeConnectionUserId))
          }

          const res = await apiRequest<{
            available: boolean
            isCurrent?: boolean
            reason?: string
          }>(`/customer/check-username?${params.toString()}`, {
            suppressToast: true,
          })

          if (seqRef.current[key] !== nextSeq) return

          setStatuses((prev) => ({
            ...prev,
            [key]: {
              checking: false,
              available: res.available,
              isCurrent: res.isCurrent,
              message:
                res.reason ||
                (res.available ? "Username available" : "Username already exists"),
            },
          }))
        } catch {
          if (seqRef.current[key] !== nextSeq) return
          setStatuses((prev) => ({
            ...prev,
            [key]: { checking: false },
          }))
        }
      }

      if (options.immediate) {
        void runLookup()
      } else {
        timersRef.current[key] = setTimeout(() => {
          void runLookup()
        }, debounceMs)
      }
    },
    [debounceMs]
  )

  return {
    statuses,
    checkUsername,
    clearStatus,
  }
}
