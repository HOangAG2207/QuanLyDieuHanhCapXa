import { useEffect, useMemo, useRef, useState } from 'react'
import { Badge } from '../../../components/ui/Badge'
import { Input } from '../../../components/ui/Input'
import { formatHamletDisplayName, getAreaLevelMeta } from '../../residents/areaLevels'
import type { Hamlet } from '../../residents/types'

type AreaTreePickerProps = {
  hamlets: Hamlet[]
  selectedIds: string[]
  onChange: (nextIds: string[]) => void
}

type TreeNode = {
  hamlet: Hamlet
  children: TreeNode[]
}

function normalizeVN(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
}

function TreeCheckbox({
  checked,
  indeterminate,
  onChange,
}: {
  checked: boolean
  indeterminate: boolean
  onChange: () => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ref.current) {
      ref.current.indeterminate = indeterminate
    }
  }, [indeterminate])

  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      onChange={onChange}
      className="size-4 shrink-0 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
    />
  )
}

function buildTree(hamlets: Hamlet[]): {
  roots: TreeNode[]
  byId: Map<string, Hamlet>
  nodeMap: Map<string, TreeNode>
  parentMap: Map<string, string | null>
  allParentIds: string[]
  level1Ids: string[]
} {
  const byId = new Map<string, Hamlet>()
  const nodeMap = new Map<string, TreeNode>()
  const parentMap = new Map<string, string | null>()

  const sorted = [...hamlets].sort(
    (a, b) => a.level - b.level || a.sort_order - b.sort_order || a.name.localeCompare(b.name, 'vi'),
  )

  for (const h of sorted) {
    byId.set(h.id, h)
    nodeMap.set(h.id, { hamlet: h, children: [] })
    parentMap.set(h.id, h.parent_id ?? null)
  }

  const roots: TreeNode[] = []
  for (const h of sorted) {
    const node = nodeMap.get(h.id)!
    if (h.parent_id && nodeMap.has(h.parent_id)) {
      nodeMap.get(h.parent_id)!.children.push(node)
    } else {
      roots.push(node)
    }
  }

  const allParentIds: string[] = []
  const level1Ids: string[] = []
  for (const node of nodeMap.values()) {
    if (node.children.length > 0) {
      allParentIds.push(node.hamlet.id)
      if (node.hamlet.level === 1) {
        level1Ids.push(node.hamlet.id)
      }
    }
  }

  return { roots, byId, nodeMap, parentMap, allParentIds, level1Ids }
}

function collectSubtreeIds(node: TreeNode): string[] {
  const ids = [node.hamlet.id]
  for (const child of node.children) {
    ids.push(...collectSubtreeIds(child))
  }
  return ids
}

function hasAnySelectedDescendant(node: TreeNode, selectedSet: Set<string>): boolean {
  for (const child of node.children) {
    if (selectedSet.has(child.hamlet.id) || hasAnySelectedDescendant(child, selectedSet)) {
      return true
    }
  }
  return false
}

function collectVisibleIds(
  nodes: TreeNode[],
  query: string,
  onlySelected: boolean,
  selectedSet: Set<string>,
): { visible: Set<string>; forceExpand: Set<string> } {
  const visible = new Set<string>()
  const forceExpand = new Set<string>()
  const q = normalizeVN(query)

  function walk(node: TreeNode, ancestorMatchedSearch: boolean): boolean {
    const h = node.hamlet
    const selfSearchMatch =
      !q ||
      ancestorMatchedSearch ||
      normalizeVN(h.name).includes(q) ||
      normalizeVN(h.code).includes(q)

    let anyChildVisible = false
    for (const child of node.children) {
      if (walk(child, ancestorMatchedSearch || (Boolean(q) && selfSearchMatch))) {
        anyChildVisible = true
      }
    }

    const selfSelectedMatch = !onlySelected || selectedSet.has(h.id)
    const selfVisible = selfSearchMatch && selfSelectedMatch

    if (selfVisible || anyChildVisible) {
      visible.add(h.id)
      if (anyChildVisible && (Boolean(q) || onlySelected)) {
        forceExpand.add(h.id)
      }
      return true
    }
    return false
  }

  for (const root of nodes) {
    walk(root, false)
  }
  return { visible, forceExpand }
}

export function AreaTreePicker({ hamlets, selectedIds, onChange }: AreaTreePickerProps) {
  const { roots, byId, nodeMap, parentMap, allParentIds, level1Ids } = useMemo(
    () => buildTree(hamlets),
    [hamlets],
  )
  const [search, setSearch] = useState('')
  const [onlySelected, setOnlySelected] = useState(false)
  const [expandedSet, setExpandedSet] = useState<Set<string>>(() => new Set(level1Ids))

  // Ensure level-1 nodes are expanded initially once hamlets load
  const [initialized, setInitialized] = useState(false)
  if (!initialized && level1Ids.length > 0) {
    setInitialized(true)
    setExpandedSet(new Set(level1Ids))
  }

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])

  const { visible, forceExpand } = useMemo(
    () => collectVisibleIds(roots, search, onlySelected, selectedSet),
    [roots, search, onlySelected, selectedSet],
  )

  const toggleSelect = (id: string) => {
    const node = nodeMap.get(id)
    if (!node) return

    const next = new Set(selectedIds)
    const subtree = collectSubtreeIds(node)

    if (next.has(id)) {
      // Uncheck this node and all its descendants
      for (const sid of subtree) {
        next.delete(sid)
      }
      // Uncheck any ancestor since not all its children remain selected
      let cur = parentMap.get(id) ?? null
      const seen = new Set<string>()
      while (cur && !seen.has(cur)) {
        seen.add(cur)
        next.delete(cur)
        cur = parentMap.get(cur) ?? null
      }
    } else {
      // Check this node and all its descendants
      for (const sid of subtree) {
        next.add(sid)
      }
      // Auto-check ancestors whose direct children are now all checked
      let cur = parentMap.get(id) ?? null
      const seen = new Set<string>()
      while (cur && !seen.has(cur)) {
        seen.add(cur)
        const parentNode = nodeMap.get(cur)
        if (
          parentNode &&
          parentNode.children.length > 0 &&
          parentNode.children.every((c) => next.has(c.hamlet.id))
        ) {
          next.add(cur)
          cur = parentMap.get(cur) ?? null
        } else {
          break
        }
      }
    }

    onChange(Array.from(next))
  }

  const toggleExpand = (id: string) => {
    setExpandedSet((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const isAllExpanded = allParentIds.length > 0 && allParentIds.every((id) => expandedSet.has(id))

  const toggleExpandAll = () => {
    if (isAllExpanded) {
      setExpandedSet(new Set())
    } else {
      setExpandedSet(new Set(allParentIds))
    }
  }

  const selectedHamlets = useMemo(
    () => selectedIds.map((id) => byId.get(id)).filter((h): h is Hamlet => Boolean(h)),
    [selectedIds, byId],
  )

  const renderNode = (node: TreeNode, depth: number) => {
    const h = node.hamlet
    if (!visible.has(h.id)) return null

    const hasChildren = node.children.length > 0
    const isExpanded = forceExpand.has(h.id) || expandedSet.has(h.id)
    const checked = selectedSet.has(h.id)
    const indeterminate = !checked && hasChildren && hasAnySelectedDescendant(node, selectedSet)
    const meta = getAreaLevelMeta(h.level)

    return (
      <div key={h.id}>
        <div
          style={{ paddingLeft: `${depth * 20 + 6}px` }}
          className={`flex items-center gap-1.5 rounded-lg py-1.5 pr-2.5 text-sm transition-colors ${
            checked
              ? 'bg-primary-50/70 text-primary-900'
              : indeterminate
                ? 'bg-primary-50/30 text-slate-800'
                : 'text-slate-700 hover:bg-slate-100/80'
          }`}
        >
          {hasChildren ? (
            <button
              type="button"
              aria-label={isExpanded ? `Thu gọn ${h.name}` : `Mở rộng ${h.name}`}
              onClick={() => toggleExpand(h.id)}
              className="flex size-5 shrink-0 cursor-pointer items-center justify-center rounded text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`size-3.5 transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                aria-hidden="true"
              >
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          ) : (
            <span className="size-5 shrink-0" aria-hidden="true" />
          )}

          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
            <TreeCheckbox
              checked={checked}
              indeterminate={indeterminate}
              onChange={() => toggleSelect(h.id)}
            />
            <span className="truncate font-medium text-slate-800">
              {formatHamletDisplayName(h.name, h.is_active)}
            </span>
            <Badge color={meta.tone}>Cấp {h.level}</Badge>
            {hasChildren ? (
              <span className="shrink-0 text-[11px] font-medium text-slate-400">
                ({node.children.length} con)
              </span>
            ) : null}
          </label>
        </div>

        {hasChildren && isExpanded ? (
          <div className="space-y-0.5">
            {node.children.map((child) => renderNode(child, depth + 1))}
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">
        Chọn đơn vị cấp trên sẽ tự động chọn toàn bộ đơn vị cấp dưới. Tài khoản vai trò{' '}
        <strong>Quản trị tổng (superAdmin)</strong> mặc định quản lý toàn hệ thống.
      </p>

      {/* Selected chips summary */}
      {selectedHamlets.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-primary-200/70 bg-primary-50/40 px-2.5 py-2">
          <span className="text-xs font-semibold text-primary-800">
            Đã chọn ({selectedHamlets.length}):
          </span>
          {selectedHamlets.map((h) => (
            <span
              key={h.id}
              className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-slate-700 shadow-2xs ring-1 ring-slate-200"
            >
              <span>{formatHamletDisplayName(h.name, h.is_active)}</span>
              <button
                type="button"
                aria-label={`Bỏ chọn ${h.name}`}
                onClick={() => toggleSelect(h.id)}
                className="cursor-pointer text-slate-400 hover:text-red-600"
              >
                ×
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={() => onChange([])}
            className="ml-auto cursor-pointer text-xs font-semibold text-red-600 hover:text-red-700 hover:underline"
          >
            Bỏ chọn hết
          </button>
        </div>
      ) : null}

      {/* Search + Quick Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <Input
            placeholder="Tìm nhanh theo tên hoặc mã đơn vị (không cần dấu)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onClear={() => setSearch('')}
          />
        </div>
        <button
          type="button"
          onClick={() => setOnlySelected((v) => !v)}
          disabled={selectedIds.length === 0 && !onlySelected}
          className={`inline-flex h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
            onlySelected
              ? 'border-primary-500 bg-primary-50 text-primary-700'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          Đã chọn ({selectedIds.length})
        </button>
        {allParentIds.length > 0 ? (
          <button
            type="button"
            onClick={toggleExpandAll}
            className="inline-flex h-[38px] shrink-0 cursor-pointer items-center rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            {isAllExpanded ? 'Thu gọn' : 'Mở hết'}
          </button>
        ) : null}
      </div>

      {/* Collapsible Tree Box */}
      {hamlets.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">Chưa có đơn vị hành chính nào.</p>
      ) : visible.size === 0 ? (
        <p className="rounded-lg border border-slate-200 bg-slate-50/70 py-6 text-center text-sm text-slate-500">
          Không tìm thấy đơn vị phù hợp.
        </p>
      ) : (
        <div className="max-h-72 space-y-0.5 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2">
          {roots.map((root) => renderNode(root, 0))}
        </div>
      )}
    </div>
  )
}
