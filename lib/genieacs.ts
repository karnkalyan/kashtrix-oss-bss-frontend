/**
 * Safely unwrap a GenieACS parameter value (which may be a raw `{ _value, _object, _writable }`
 * node or `{ _object, _writable }` container) into a displayable string, never returning an object.
 */
export function safeGenieStr(val: unknown): string {
  if (val == null) return "";
  if (typeof val === "object") {
    const obj = val as Record<string, unknown>;
    if ("_value" in obj) {
      return obj._value == null ? "" : String(obj._value);
    }
    return "";
  }
  return String(val);
}
