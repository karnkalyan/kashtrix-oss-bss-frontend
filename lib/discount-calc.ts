export interface DiscountableLineInput {
  itemName?: string | null
  referenceId?: string | null
  total: number
  isTaxable?: boolean
  isTscApplicable?: boolean
  allowDiscount?: boolean
  discountAmount?: number | null
}

const r2 = (v: number) => Math.round((Number(v || 0) + Number.EPSILON) * 100) / 100

/**
 * Mirrors backend allocateTaxAwareDiscount for UI invoice & order item display.
 */
export function allocateLineDiscountsUI<T extends DiscountableLineInput>(
  items: T[],
  totalDiscountWithTax: number,
  tscPercentage = 10
) {
  const tscRate = Number(tscPercentage || 0) / 100
  const targetDisc = Math.max(0, Number(totalDiscountWithTax || 0))

  // If backend already persisted per-line discountAmount, respect it directly
  const hasPersistedLineDiscounts = items.some((it) => Number(it.discountAmount || 0) > 0)

  let discountables = items.filter((it) => Number(it.total || 0) > 0 && it.allowDiscount === true)
  if (discountables.length === 0) {
    discountables = items.filter(
      (it) =>
        Number(it.total || 0) > 0 &&
        (it.isTscApplicable === true || /internet|support|maintenance|maintance/i.test(String(it.itemName || "")))
    )
  }
  if (discountables.length === 0) {
    discountables = items.filter((it) => Number(it.total || 0) > 0)
  }

  const discountableSet = new Set(discountables)
  let denom = 0
  if (!hasPersistedLineDiscounts && targetDisc > 0) {
    for (const it of discountables) {
      const w = Math.max(0, Number(it.total || 0))
      const t = it.isTscApplicable === true ? tscRate : 0
      const v = it.isTaxable !== false ? 0.13 : 0
      denom += w * (1 + t) * (1 + v)
    }
  }
  const k = !hasPersistedLineDiscounts && denom > 0 && targetDisc > 0 ? Math.min(1, targetDisc / denom) : 0

  let subTotal = 0
  let preTaxDiscountTotal = 0
  let netSubTotal = 0
  let tscTotal = 0
  let taxableAmount = 0
  let vatAmount = 0
  let netTotal = 0

  const lines = items.map((it) => {
    const basic = Math.max(0, Number(it.total || 0))
    const disc = hasPersistedLineDiscounts
      ? Math.min(r2(basic), Math.max(0, r2(Number(it.discountAmount || 0))))
      : discountableSet.has(it) && k > 0
      ? Math.min(r2(basic), r2(basic * k))
      : 0
    const netAmt = Math.max(0, r2(basic - disc))
    const t = it.isTscApplicable === true && netAmt > 0 ? tscRate : 0
    const isTaxable = it.isTaxable !== false
    const itemTsc = t > 0 ? r2(netAmt * t) : 0
    const itemTaxable = isTaxable ? r2(netAmt + itemTsc) : 0
    const itemVat = isTaxable && netAmt > 0 ? r2(itemTaxable * 0.13) : 0
    const itemNet = r2(netAmt + itemTsc + itemVat)

    subTotal = r2(subTotal + r2(basic))
    preTaxDiscountTotal = r2(preTaxDiscountTotal + disc)
    netSubTotal = r2(netSubTotal + netAmt)
    tscTotal = r2(tscTotal + itemTsc)
    taxableAmount = r2(taxableAmount + itemTaxable)
    vatAmount = r2(vatAmount + itemVat)
    netTotal = r2(netTotal + itemNet)

    return {
      ...it,
      rate: r2(basic),
      lineDiscount: disc,
      discountedTotal: netAmt,
      itemTsc,
      itemVat,
      itemNet,
    }
  })

  return {
    lines,
    subTotal,
    preTaxDiscountTotal,
    netSubTotal,
    tscTotal,
    taxableAmount,
    vatAmount,
    netTotal,
  }
}
