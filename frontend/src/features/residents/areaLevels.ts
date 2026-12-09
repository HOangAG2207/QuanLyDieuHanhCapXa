import type { BadgeColor } from '../../components/ui/Badge'
import type { Hamlet } from './types'

export type AreaLevelMeta = {
  level: number
  label: string
  shortLabel: string
  tone: BadgeColor
  unitTypes: { value: string; label: string }[]
}

/**
 * Central configuration for administrative unit levels.
 * Extensible: adding a 4th level later only requires appending an entry here.
 */
export const AREA_LEVELS: AreaLevelMeta[] = [
  {
    level: 1,
    label: 'Cấp 1 — Tỉnh / Thành phố',
    shortLabel: 'Cấp 1 (Tỉnh/TP)',
    tone: 'indigo',
    unitTypes: [
      { value: 'province', label: 'Tỉnh' },
      { value: 'city', label: 'Thành phố trực thuộc TW' },
    ],
  },
  {
    level: 2,
    label: 'Cấp 2 — Xã / Phường / Đặc khu',
    shortLabel: 'Cấp 2 (Xã/Phường)',
    tone: 'blue',
    unitTypes: [
      { value: 'commune', label: 'Xã' },
      { value: 'ward', label: 'Phường' },
      { value: 'special_zone', label: 'Đặc khu' },
    ],
  },
  {
    level: 3,
    label: 'Cấp 3 — Khóm / Ấp / Thôn / Tổ dân phố',
    shortLabel: 'Cấp 3 (Khóm/Ấp/Thôn)',
    tone: 'emerald',
    unitTypes: [
      { value: 'hamlet', label: 'Thôn / Ấp' },
      { value: 'quarter', label: 'Khóm / Khu phố' },
      { value: 'residential_group', label: 'Tổ dân phố' },
    ],
  },
]

const UNIT_TYPE_LABELS: Record<string, string> = {
  province: 'Tỉnh',
  city: 'Thành phố',
  commune: 'Xã',
  ward: 'Phường',
  special_zone: 'Đặc khu',
  hamlet: 'Thôn / Ấp',
  quarter: 'Khóm / Khu phố',
  residential_group: 'Tổ dân phố',
  sub_unit: 'Đơn vị trực thuộc',
}

export function getAreaLevelMeta(level: number): AreaLevelMeta {
  const found = AREA_LEVELS.find((l) => l.level === level)
  if (found) return found
  return {
    level,
    label: `Cấp ${level}`,
    shortLabel: `Cấp ${level}`,
    tone: 'slate',
    unitTypes: [{ value: 'sub_unit', label: 'Đơn vị trực thuộc' }],
  }
}

export function getUnitTypeLabel(unitType?: string): string {
  if (!unitType) return '—'
  return UNIT_TYPE_LABELS[unitType] ?? unitType
}

export type TreeHamletNode = {
  hamlet: Hamlet
  depth: number
}

/**
 * Orders a flat list of administrative units into a depth-first tree (supports arbitrary depth).
 * Units whose parent is not in the current list (e.g. scoped subtrees) are treated as roots.
 */
export function buildHamletTreeList(items: Hamlet[]): TreeHamletNode[] {
  const byId = new Map<string, Hamlet>()
  for (const h of items) byId.set(h.id, h)

  const childrenMap = new Map<string, Hamlet[]>()
  const roots: Hamlet[] = []

  for (const h of items) {
    if (h.parent_id && byId.has(h.parent_id)) {
      const list = childrenMap.get(h.parent_id) ?? []
      list.push(h)
      childrenMap.set(h.parent_id, list)
    } else {
      roots.push(h)
    }
  }

  const sortFn = (a: Hamlet, b: Hamlet) =>
    a.level - b.level || a.sort_order - b.sort_order || a.name.localeCompare(b.name, 'vi')

  roots.sort(sortFn)
  for (const list of childrenMap.values()) list.sort(sortFn)

  const result: TreeHamletNode[] = []
  const visited = new Set<string>()

  const visit = (node: Hamlet, depth: number) => {
    if (visited.has(node.id)) return
    visited.add(node.id)
    result.push({ hamlet: node, depth })
    const kids = childrenMap.get(node.id)
    if (kids) {
      for (const k of kids) visit(k, depth + 1)
    }
  }

  for (const r of roots) visit(r, 0)
  return result
}

export function formatHamletDisplayName(name: string, isActive?: boolean): string {
  return isActive === false ? `${name} !` : name
}

export function formatHamletOptionLabel(h: Hamlet, depth: number): string {
  const indent = depth > 0 ? `${'— '.repeat(depth)}` : ''
  const suffix = h.is_active ? '' : ' !'
  return `${indent}${h.name} (Cấp ${h.level})${suffix}`
}

/**
 * Keeps all active units plus any specific IDs currently bound to a record being edited,
 * so inactive units are hidden from new selections without breaking existing records.
 */
export function filterSelectableHamlets(
  items: Hamlet[],
  keepIds?: string | string[] | null,
): Hamlet[] {
  const keepSet = new Set<string>()
  if (typeof keepIds === 'string' && keepIds) {
    keepSet.add(keepIds)
  } else if (Array.isArray(keepIds)) {
    for (const id of keepIds) {
      if (id) keepSet.add(id)
    }
  }
  return items.filter((h) => h.is_active || keepSet.has(h.id))
}

export function buildInactiveHamletIds(items: Hamlet[]): Set<string> {
  const set = new Set<string>()
  for (const h of items) {
    if (!h.is_active) set.add(h.id)
  }
  return set
}
