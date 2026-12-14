export const auditPlaceIdPattern = /^[A-Za-z0-9_-]{1,512}$/;

export function parseAuditPlaceId(value: unknown): string | undefined {
  return typeof value === "string" && auditPlaceIdPattern.test(value) ? value : undefined;
}

export function withAuditPlaceId(path: string, placeId?: string) {
  return placeId ? path + "?" + new URLSearchParams({ placeId }) : path;
}
