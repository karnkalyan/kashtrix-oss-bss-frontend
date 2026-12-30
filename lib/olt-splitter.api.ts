import { apiRequest } from "@/lib/api"
import { OLT, OLTStats, OLTPort, CreateOLTDTO, UpdateOLTDTO } from "@/types/index"
import { Splitter, SplitterStats, CreateSplitterDTO, UpdateSplitterDTO } from "@/types/index"

// OLT specific API functions
export const oltApi = {
  getAll: () => apiRequest<OLT[]>('/olt'),
  getById: (id: string) => apiRequest<OLT>(`/olt/${id}`),
  getStats: () => apiRequest<OLTStats>('/olt/stats'),
  getPorts: (id: string) => apiRequest<OLTPort[]>(`/olt/${id}/ports`),
  create: (data: CreateOLTDTO) => apiRequest<OLT>('/olt', {
    method: 'POST',
    body: JSON.stringify(data),
  }),
  update: (id: string, data: UpdateOLTDTO) => apiRequest<OLT>(`/olt/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  }),
  delete: (id: string) => apiRequest<{ success: boolean }>(`/olt/${id}`, {
    method: 'DELETE',
  }),
};

// Splitter specific API functions
export const splitterApi = {
  getAll: async (limit = 500): Promise<Splitter[]> => {
    const res = await apiRequest<any>(`/splitter?limit=${limit}`)
    const raw = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : []
    return raw.map((sp: any) => {
      const loc =
        typeof sp.location === "string"
          ? sp.location
          : sp.location && typeof sp.location === "object"
            ? sp.location.site || sp.location.description || (sp.location.latitude && sp.location.longitude ? `${Number(sp.location.latitude).toFixed(5)}, ${Number(sp.location.longitude).toFixed(5)}` : "—")
            : "—"
      return {
        ...sp,
        id: String(sp.id),
        name: String(sp.name || sp.splitterId || `Splitter #${sp.id}`),
        type: String(sp.type || sp.splitRatio || `1:${sp.portCount || 8}`).replace(":", "x"),
        location: loc,
        connectedOltName: String(sp.connectedOltName || sp.olt?.name || sp.oltName || sp.masterSplitterId || "—"),
        usedCapacity: Number(sp.usedCapacity ?? sp.usedPorts ?? 0),
        totalCapacity: Number(sp.totalCapacity ?? sp.portCount ?? 8),
        status: sp.status || "active",
      }
    })
  },
  getById: (id: string) => apiRequest<Splitter>(`/splitter/${id}`),
  getStats: () => apiRequest<SplitterStats>('/splitter/stats'),
  getAvailableOlts: async (): Promise<OLT[]> => {
    const res = await apiRequest<any>('/splitter/available-olts')
    return Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : []
  },
  create: (data: CreateSplitterDTO) => apiRequest<Splitter>('/splitter', {
    method: 'POST',
    body: JSON.stringify(data),
  }),
  update: (id: string, data: UpdateSplitterDTO) => apiRequest<Splitter>(`/splitter/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  }),
  delete: (id: string) => apiRequest<{ success: boolean }>(`/splitter/${id}`, {
    method: 'DELETE',
  }),
};