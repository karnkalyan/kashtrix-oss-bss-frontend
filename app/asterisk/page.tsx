"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import VoipPage from "@/app/voip/page"

export default function AsteriskPage() {
  const router = useRouter()
  useEffect(() => {
    router.replace("/voip")
  }, [router])
  return <VoipPage />
}
