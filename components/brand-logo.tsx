import Image from "next/image"
import { cn } from "@/lib/utils"

const assets = {
  icon: {
    light: "/kashtrix-logo/icons-logo.png",
    dark: "/kashtrix-logo/icons-logo-dark.png",
  },
  text: {
    light: "/kashtrix-logo/text-logo.png",
    dark: "/kashtrix-logo/text-logo-dark.png",
  },
  complete: {
    light: "/kashtrix-logo/logo.png",
    dark: "/kashtrix-logo/logo-dark.png",
  },
  wide: {
    light: "/kashtrix-logo/wide-logo.png",
    dark: "/kashtrix-logo/wide-logo-dark.png",
  },
} as const

const sizes = {
  icon: { width: 72, height: 40 },
  text: { width: 218, height: 24 },
  complete: { width: 174, height: 80 },
  wide: { width: 220, height: 30 },
} as const

type BrandLogoProps = {
  variant?: keyof typeof assets
  className?: string
  priority?: boolean
  tone?: "auto" | "light" | "dark"
}

export function BrandLogo({ variant = "wide", className, priority = false, tone = "auto" }: BrandLogoProps) {
  const size = sizes[variant]
  const pair = assets[variant]

  if (tone === "light" || tone === "dark") {
    return (
      <Image
        src={pair[tone]}
        alt="Kashtrix"
        width={size.width}
        height={size.height}
        priority={priority}
        className={cn("block h-auto w-auto object-contain", className)}
      />
    )
  }

  return (
    <>
      <Image
        src={pair.light}
        alt="Kashtrix"
        width={size.width}
        height={size.height}
        priority={priority}
        className={cn("block h-auto w-auto object-contain dark:hidden", className)}
      />
      <Image
        src={pair.dark}
        alt="Kashtrix"
        width={size.width}
        height={size.height}
        priority={priority}
        className={cn("hidden h-auto w-auto object-contain dark:block", className)}
      />
    </>
  )
}
