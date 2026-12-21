import { apiRequest } from "@/lib/api"

export type VoipProvider = "yeastar" | "asterisk"

let cachedProvider: { value: VoipProvider | null; expiresAt: number } = {
  value: null,
  expiresAt: 0,
}

function isServiceConfiguredAndEnabled(statusPayload: any): boolean {
  const data = statusPayload?.data || statusPayload
  if (!data || typeof data !== "object") return false
  if (data.isActive === false || data.isEnabled === false || data.enabled === false) return false
  if (data.configured === false) return false
  const st = String(data.status || "").toLowerCase()
  return Boolean(
    data.connected === true ||
      data.amiConnected === true ||
      data.configured === true ||
      data.isActive === true ||
      data.enabled === true ||
      st === "connected" ||
      st === "online" ||
      st === "active"
  )
}

export async function getDefaultVoipProvider(force = false): Promise<VoipProvider | null> {
  if (!force && Date.now() < cachedProvider.expiresAt) {
    return cachedProvider.value
  }

  let provider: VoipProvider | null = null

  try {
    const activeRes = await apiRequest<any>("/voip/active", { method: "GET", suppressToast: true }).catch(() => null)
    const activeCode = String(activeRes?.data?.code || "").toUpperCase()
    if (activeCode === "ASTERISK") {
      provider = "asterisk"
    } else if (activeCode === "YEASTAR") {
      provider = "yeastar"
    }

    if (provider) {
      cachedProvider = {
        value: provider,
        expiresAt: Date.now() + 30_000,
      }
      return provider
    }
  } catch {}

  try {
    const servicesRes = await apiRequest<any>("/services/isp", { method: "GET", suppressToast: true }).catch(() => null)
    const rawList = Array.isArray(servicesRes)
      ? servicesRes
      : Array.isArray(servicesRes?.data)
        ? servicesRes.data
        : null

    if (rawList) {
      const voipServices = rawList.filter((item: any) => {
        const isActive = item?.isActive !== false && item?.isEnabled !== false && item?.isDeleted !== true
        const cat = String(item?.service?.category || "").toUpperCase()
        const code = String(item?.service?.code || item?.code || "").toUpperCase()
        return isActive && (cat === "VOIP" || code === "YEASTAR" || code === "ASTERISK")
      })

      const preferred = voipServices.find((item: any) => item?.config?.isDefault === true) || voipServices[0]
      const code = String(preferred?.service?.code || preferred?.code || "").toUpperCase()
      if (code === "ASTERISK") provider = "asterisk"
      else if (code === "YEASTAR") provider = "yeastar"
    }
  } catch {}

  cachedProvider = {
    value: provider,
    expiresAt: Date.now() + 30_000,
  }
  return provider
}

export async function makeVoipCall({
  extension,
  number,
}: {
  extension: string
  number: string
}) {
  return apiRequest<any>("/voip/calls/make", {
    method: "POST",
    body: JSON.stringify({
      extension,
      caller: extension,
      callee: number,
      number,
      autoanswer: "yes",
    }),
  })
}
