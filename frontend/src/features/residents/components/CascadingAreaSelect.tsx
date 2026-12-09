import { useMemo, useState } from 'react'
import { Select } from '../../../components/ui/Select'
import type { Hamlet } from '../types'

type CascadingAreaSelectProps = {
  hamlets: Hamlet[]
  value: string
  onChange: (nextId: string) => void
  required?: boolean
  /** When true (e.g. provincial schools), selecting Level 1 alone produces a valid value. */
  allowLevel1?: boolean
  error?: string
}

/**
 * 3-tier cascading administrative unit selector:
 *   Level 1 (Tỉnh / Thành phố) -> Level 2 (Xã / Phường / Đặc khu) -> Level 3 (Khóm / Ấp / Thôn).
 * Automatically hides inactive units unless they belong to the currently selected record's ancestry.
 */
export function CascadingAreaSelect({
  hamlets,
  value,
  onChange,
  required = false,
  allowLevel1 = false,
  error,
}: CascadingAreaSelectProps) {
  const [draftL1, setDraftL1] = useState('')

  const byId = useMemo(() => {
    const map = new Map<string, Hamlet>()
    for (const h of hamlets) map.set(h.id, h)
    return map
  }, [hamlets])

  // Keep all active units plus every ancestor of the currently bound value (for editing legacy records)
  const ancestorIds = useMemo(() => {
    const ids = new Set<string>()
    let cur = value ? byId.get(value) : undefined
    while (cur) {
      ids.add(cur.id)
      cur = cur.parent_id ? byId.get(cur.parent_id) : undefined
    }
    return ids
  }, [value, byId])

  const selectable = useMemo(
    () =>
      hamlets
        .filter((h) => h.is_active || ancestorIds.has(h.id))
        .sort(
          (a, b) =>
            a.level - b.level || a.sort_order - b.sort_order || a.name.localeCompare(b.name, 'vi'),
        ),
    [hamlets, ancestorIds],
  )

  const level1Options = useMemo(() => selectable.filter((h) => h.level === 1), [selectable])

  // Derive the 3-level selection purely from `value` + `draftL1` (no effect/setState sync needed)
  const { selectedL1, selectedL2, selectedL3 } = useMemo(() => {
    const current = value ? byId.get(value) : undefined
    if (current) {
      if (current.level >= 3) {
        const p2 = current.parent_id ? byId.get(current.parent_id) : undefined
        const p1 = p2?.parent_id ? byId.get(p2.parent_id) : undefined
        return {
          selectedL1: p1?.id ?? '',
          selectedL2: p2?.id ?? '',
          selectedL3: current.id,
        }
      }
      if (current.level === 2) {
        const p1 = current.parent_id ? byId.get(current.parent_id) : undefined
        return {
          selectedL1: p1?.id ?? '',
          selectedL2: current.id,
          selectedL3: '',
        }
      }
      return {
        selectedL1: current.id,
        selectedL2: '',
        selectedL3: '',
      }
    }

    const defaultL1 =
      draftL1 && level1Options.some((h) => h.id === draftL1)
        ? draftL1
        : level1Options.length === 1
          ? level1Options[0].id
          : ''
    return { selectedL1: defaultL1, selectedL2: '', selectedL3: '' }
  }, [value, byId, draftL1, level1Options])

  const level2Options = useMemo(
    () => selectable.filter((h) => h.level === 2 && (!selectedL1 || h.parent_id === selectedL1)),
    [selectable, selectedL1],
  )

  const level3Options = useMemo(
    () => (selectedL2 ? selectable.filter((h) => h.level >= 3 && h.parent_id === selectedL2) : []),
    [selectable, selectedL2],
  )

  const handleL1Change = (nextL1: string) => {
    setDraftL1(nextL1)
    if (allowLevel1) {
      onChange(nextL1)
    } else {
      onChange('')
    }
  }

  const handleL2Change = (nextL2: string) => {
    if (nextL2) {
      onChange(nextL2)
    } else if (allowLevel1 && selectedL1) {
      onChange(selectedL1)
    } else {
      onChange('')
    }
  }

  const handleL3Change = (nextL3: string) => {
    if (nextL3) {
      onChange(nextL3)
    } else if (selectedL2) {
      onChange(selectedL2)
    } else if (allowLevel1 && selectedL1) {
      onChange(selectedL1)
    } else {
      onChange('')
    }
  }

  const reqMark = required ? ' *' : ''

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Select
          label={`Tỉnh / Thành phố${reqMark}`}
          value={selectedL1}
          onChange={(e) => handleL1Change(e.target.value)}
        >
          <option value="">-- Chọn Tỉnh / TP --</option>
          {level1Options.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </Select>

        <Select
          label={`Xã / Phường / Đặc khu${reqMark}`}
          value={selectedL2}
          disabled={!selectedL1}
          onChange={(e) => handleL2Change(e.target.value)}
        >
          <option value="">-- Chọn Xã / Phường --</option>
          {level2Options.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </Select>

        <Select
          label="Khóm / Ấp / Thôn"
          value={selectedL3}
          disabled={!selectedL2 || level3Options.length === 0}
          onChange={(e) => handleL3Change(e.target.value)}
        >
          <option value="">
            {!selectedL2
              ? '-- Chọn Xã trước --'
              : level3Options.length === 0
                ? '-- Không có cấp dưới --'
                : '-- Chọn Khóm / Ấp --'}
          </option>
          {level3Options.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </Select>
      </div>
      {error ? <p className="text-xs font-medium text-red-600">{error}</p> : null}
    </div>
  )
}
