import { useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { Pagination } from '../../../components/ui/Pagination'
import { Select } from '../../../components/ui/Select'
import { ApiError } from '../../../lib/apiClient'
import { useDebouncedValue } from '../../../lib/useDebouncedValue'
import { selectIsSuperAdmin, useAuthStore } from '../../../stores/authStore'
import { toast } from '../../../stores/toastStore'
import { NoPermission, PageHeader } from '../../population/components/common'
import { useDeleteHamlet, useHamlets } from '../api'
import { getAreaLevelMeta, getUnitTypeLabel } from '../areaLevels'
import { AreaUnitForm } from '../components/AreaUnitForm'
import type { Hamlet } from '../types'

function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
}

/** A unit the user manages (not just sees as the parent of units they manage). */
const inScope = (h: Hamlet | undefined) => h?.in_scope !== false

const byOrder = (a: Hamlet, b: Hamlet) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, 'vi')

type FormState = { editing: Hamlet | null; level: number; parent: Hamlet | null }

const searchIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4">
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </svg>
)

/**
 * Danh mục đơn vị hành chính, sized for a whole province (An Giang: 102 xã/phường/đặc khu,
 * each with many khóm/ấp). Only the communes are loaded up front; the khóm/ấp of a commune
 * load, page by page, when it is selected. The selected commune is kept in ?unit=.
 */
export function AreasPage() {
  const canRead = useAuthStore((s) => s.hasPermission('areas:read'))
  const canCreate = useAuthStore((s) => s.hasPermission('areas:create'))
  const canUpdate = useAuthStore((s) => s.hasPermission('areas:update'))
  const canDelete = useAuthStore((s) => s.hasPermission('areas:delete'))
  // Only the system administrator sees inactive units and their status.
  const isAdmin = useAuthStore(selectIsSuperAdmin)
  const onlyActive = isAdmin ? undefined : true

  const [params, setParams] = useSearchParams()
  const unitId = params.get('unit') ?? ''
  const pickedSearch = params.get('q') ?? ''

  const [provinceId, setProvinceId] = useState('')
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [form, setForm] = useState<FormState | null>(null)

  // withAncestors: a user managing some khóm of a phường still sees that phường (read-only).
  const provincesQ = useHamlets({ level: 1, page: 1, pageSize: 50, withAncestors: true, isActive: onlyActive }, canRead)
  const communesQ = useHamlets({ level: 2, page: 1, pageSize: 500, withAncestors: true, isActive: onlyActive }, canRead)
  const remove = useDeleteHamlet()

  const provinces = useMemo(() => [...(provincesQ.data?.data ?? [])].sort(byOrder), [provincesQ.data])
  const allCommunes = useMemo(() => [...(communesQ.data?.data ?? [])].sort(byOrder), [communesQ.data])
  const province = provinces.find((p) => p.id === provinceId) ?? provinces[0]

  // An officer's scope starts at the commune, so no province is visible: show every commune in scope.
  const communes = useMemo(
    () => (province ? allCommunes.filter((c) => c.parent_id === province.id) : allCommunes),
    [allCommunes, province],
  )
  const visibleCommunes = useMemo(() => {
    const q = fold(search)
    return communes.filter(
      (c) =>
        (!typeFilter || c.unit_type === typeFilter) &&
        (statusFilter === '' || String(c.is_active) === statusFilter) &&
        (!q || fold(c.name).includes(q) || c.code.toLowerCase().includes(q)),
    )
  }, [communes, search, typeFilter, statusFilter])

  const selected = allCommunes.find((c) => c.id === unitId) ?? (communes.length === 1 ? communes[0] : undefined)
  const singleCommune = allCommunes.length === 1

  if (!canRead) return <NoPermission module="Đơn vị hành chính" />

  const selectCommune = (id: string, q?: string) => {
    const next = new URLSearchParams()
    if (id) next.set('unit', id)
    if (q) next.set('q', q)
    setParams(next, { replace: true })
  }

  const onDelete = (unit: Hamlet) => {
    if (!window.confirm(`Xoá đơn vị "${unit.name}"? Chỉ xoá được đơn vị chưa có đơn vị trực thuộc và chưa có dữ liệu.`)) return
    remove.mutate(unit.id, {
      onSuccess: () => {
        toast.success(`Đã xoá "${unit.name}".`)
        if (unit.id === selected?.id) selectCommune('')
      },
      onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Xoá thất bại'),
    })
  }

  // A unit may only be moved under a parent the user manages (or stay where it is).
  const parentOptions = form
    ? (form.level === 2 ? provinces : form.level === 3 ? allCommunes : []).filter(
        (p) => inScope(p) || p.id === form.editing?.parent_id,
      )
    : []
  const formTitle = form
    ? `${form.editing ? 'Cập nhật' : 'Thêm'} ${getAreaLevelMeta(form.level).label.split('—')[1]?.trim().toLowerCase() ?? 'đơn vị'}`
    : ''

  return (
    <div className="space-y-4">
      <PageHeader
        title="Đơn vị hành chính"
        description="Danh mục Tỉnh/TP → Xã/Phường/Đặc khu → Khóm/Ấp/Thôn/Tổ dân phố. Chọn một xã để xem và quản lý các khóm, ấp trực thuộc."
        actions={
          <>
            {provinces.length > 1 ? (
              <div className="w-56">
                <Select
                  aria-label="Chọn tỉnh/thành phố"
                  value={province?.id ?? ''}
                  onChange={(e) => {
                    setProvinceId(e.target.value)
                    selectCommune('')
                  }}
                >
                  {provinces.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}
            {province && canUpdate && inScope(province) ? (
              <Button variant="secondary" onClick={() => setForm({ editing: province, level: 1, parent: null })}>
                Sửa {province.name}
              </Button>
            ) : null}
            {canCreate && provinces.length === 0 && allCommunes.length === 0 && !communesQ.isPending ? (
              <Button onClick={() => setForm({ editing: null, level: 1, parent: null })}>+ Thêm tỉnh/TP</Button>
            ) : null}
          </>
        }
      />

      <div className={`grid gap-4 ${singleCommune ? '' : 'lg:grid-cols-[340px_minmax(0,1fr)]'}`}>
        {/* Commune list */}
        {singleCommune ? null : (
          <aside className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs lg:sticky lg:top-4 lg:max-h-[calc(100vh-8rem)] lg:self-start">
            <div className="space-y-2 border-b border-slate-100 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-bold tracking-wide text-primary-700 uppercase">
                  Xã/Phường/Đặc khu ({visibleCommunes.length}
                  {visibleCommunes.length !== communes.length ? `/${communes.length}` : ''})
                </p>
                {canCreate && province && inScope(province) ? (
                  <button
                    type="button"
                    onClick={() => setForm({ editing: null, level: 2, parent: province })}
                    className="cursor-pointer rounded-md px-2 py-1 text-[13px] font-semibold text-primary-700 hover:bg-primary-50"
                  >
                    + Thêm
                  </button>
                ) : null}
              </div>
              <Input placeholder="Tìm xã, phường..." value={search} leftIcon={searchIcon} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} />
              <div className={`grid gap-2 ${isAdmin ? 'grid-cols-2' : 'grid-cols-1'}`}>
                <Select aria-label="Lọc theo loại" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                  <option value="">Mọi loại</option>
                  {getAreaLevelMeta(2).unitTypes.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </Select>
                {isAdmin ? (
                  <Select aria-label="Lọc theo trạng thái" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                    <option value="">Mọi trạng thái</option>
                    <option value="true">Hoạt động</option>
                    <option value="false">Ngừng hoạt động</option>
                  </Select>
                ) : null}
              </div>
            </div>
            <ul className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto">
              {communesQ.isPending ? (
                <ListNote>Đang tải...</ListNote>
              ) : communesQ.isError ? (
                <ListNote error>Không tải được danh sách.</ListNote>
              ) : visibleCommunes.length === 0 ? (
                <ListNote>Không có xã/phường phù hợp.</ListNote>
              ) : (
                visibleCommunes.map((c) => {
                  const active = c.id === selected?.id
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => selectCommune(c.id)}
                        className={`flex w-full cursor-pointer items-center gap-2 px-3 py-2.5 text-left transition-colors ${
                          active ? 'bg-primary-50 ring-1 ring-primary-200 ring-inset' : 'hover:bg-slate-50'
                        }`}
                      >
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate text-sm font-semibold ${c.is_active ? 'text-slate-900' : 'text-slate-400 line-through'}`}>
                            {c.name}
                          </span>
                          <span className="block text-xs text-slate-500">
                            {getUnitTypeLabel(c.unit_type)} · {c.code}
                          </span>
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                            (c.child_count ?? 0) === 0 ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'
                          }`}
                          title="Số khóm/ấp trực thuộc"
                        >
                          {c.child_count ?? 0}
                        </span>
                      </button>
                    </li>
                  )
                })
              )}
            </ul>
          </aside>
        )}

        {/* Selected commune */}
        {selected ? (
          <CommuneDetail
            key={`${selected.id}|${pickedSearch}`}
            commune={selected}
            initialSearch={pickedSearch}
            isAdmin={isAdmin}
            canCreate={canCreate}
            canUpdate={canUpdate}
            canDelete={canDelete}
            onEdit={(unit, level) => setForm({ editing: unit, level, parent: null })}
            onAdd={() => setForm({ editing: null, level: 3, parent: selected })}
            onDelete={onDelete}
          />
        ) : (
          <div className="flex min-h-64 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            {communesQ.isPending ? 'Đang tải...' : 'Chọn một xã/phường/đặc khu ở danh sách bên trái để xem các khóm, ấp trực thuộc.'}
          </div>
        )}
      </div>

      <Modal open={form !== null} title={formTitle} onClose={() => setForm(null)} maxWidthClass="max-w-xl">
        {form ? (
          <AreaUnitForm
            key={form.editing?.id ?? `new-${form.level}-${form.parent?.id ?? ''}`}
            editing={form.editing}
            level={form.level}
            parent={form.parent}
            parentOptions={parentOptions}
            nextOrder={(form.parent?.child_count ?? (form.level === 1 ? provinces.length : 0)) + 1}
            onClose={() => setForm(null)}
          />
        ) : null}
      </Modal>
    </div>
  )
}

function ListNote({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <li className={`px-3 py-6 text-center text-sm ${error ? 'text-red-600' : 'text-slate-500'}`}>{children}</li>
}

function CommuneDetail({
  commune,
  initialSearch,
  isAdmin,
  canCreate,
  canUpdate,
  canDelete,
  onEdit,
  onAdd,
  onDelete,
}: {
  commune: Hamlet
  initialSearch: string
  isAdmin: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
  onEdit: (unit: Hamlet, level: number) => void
  onAdd: () => void
  onDelete: (unit: Hamlet) => void
}) {
  const [search, setSearch] = useState(initialSearch)
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const debounced = useDebouncedValue(search)

  const { data, isPending, isError } = useHamlets({
    parentId: commune.id,
    search: debounced || undefined,
    isActive: !isAdmin ? true : status === '' ? undefined : status === 'true',
    page,
    pageSize,
  })
  const rows = data?.data ?? []
  const hasActions = canUpdate || canDelete
  const cols = 4 + (isAdmin ? 1 : 0) + (hasActions ? 1 : 0)
  const partial = !inScope(commune)

  return (
    <section className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-bold text-slate-900">{commune.name}</h3>
            {commune.is_active ? null : (
              <Badge color="slate" dot>
                Ngừng hoạt động
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {getUnitTypeLabel(commune.unit_type)} · Mã <span className="font-mono text-slate-700">{commune.code}</span>
            {commune.parent_name ? ` · Thuộc ${commune.parent_name}` : ''} · {commune.child_count ?? 0} khóm/ấp
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {canUpdate && !partial ? <ActionIconButton icon="edit" label="Sửa xã/phường" onClick={() => onEdit(commune, 2)} /> : null}
          {canDelete && !partial && (commune.child_count ?? 0) === 0 ? (
            <ActionIconButton icon="delete" label="Xoá xã/phường" onClick={() => onDelete(commune)} />
          ) : null}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-3">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <div className="w-full sm:w-60">
              <Input
                placeholder="Tìm khóm, ấp..."
                value={search}
                leftIcon={searchIcon}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                onClear={() => {
                  setSearch('')
                  setPage(1)
                }}
              />
            </div>
            {isAdmin ? <div className="w-44">
              <Select
                aria-label="Lọc theo trạng thái"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value)
                  setPage(1)
                }}
              >
                <option value="">Mọi trạng thái</option>
                <option value="true">Hoạt động</option>
                <option value="false">Ngừng hoạt động</option>
              </Select>
            </div> : null}
          </div>
          {canCreate && commune.is_active && !partial ? <Button onClick={onAdd}>+ Thêm khóm/ấp</Button> : null}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead className="border-b border-slate-200 bg-primary-50/40 text-[13px] font-semibold text-primary-700 uppercase">
              <tr>
                <th className="w-16 px-4 py-3">TT</th>
                <th className="px-4 py-3">Mã</th>
                <th className="px-4 py-3">Tên khóm/ấp</th>
                <th className="px-4 py-3">Loại</th>
                {isAdmin ? <th className="px-4 py-3">Trạng thái</th> : null}
                {hasActions ? <th className="px-4 py-3 text-right">Thao tác</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isPending ? (
                <TableNote cols={cols}>Đang tải dữ liệu...</TableNote>
              ) : isError ? (
                <TableNote cols={cols} error>
                  Không tải được danh sách khóm/ấp.
                </TableNote>
              ) : rows.length === 0 ? (
                <TableNote cols={cols}>
                  {debounced || status
                    ? 'Không có khóm/ấp phù hợp.'
                    : partial
                      ? 'Bạn chưa được phân công khóm/ấp nào ở đơn vị này.'
                      : 'Xã này chưa có khóm/ấp nào.'}
                </TableNote>
              ) : (
                rows.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-slate-500">{h.sort_order}</td>
                    <td className="px-4 py-3 font-mono text-[13px] text-slate-600">{h.code}</td>
                    <td className={`px-4 py-3 font-semibold ${h.is_active ? 'text-slate-900' : 'text-slate-400'}`}>{h.name}</td>
                    <td className="px-4 py-3 text-slate-600">{getUnitTypeLabel(h.unit_type)}</td>
                    {isAdmin ? (
                      <td className="px-4 py-3">
                        <Badge color={h.is_active ? 'emerald' : 'slate'} dot>
                          {h.is_active ? 'Hoạt động' : 'Ngừng hoạt động'}
                        </Badge>
                      </td>
                    ) : null}
                    {hasActions ? (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canUpdate ? <ActionIconButton icon="edit" label="Sửa khóm/ấp" onClick={() => onEdit(h, 3)} /> : null}
                          {canDelete ? <ActionIconButton icon="delete" label="Xoá khóm/ấp" onClick={() => onDelete(h)} /> : null}
                        </div>
                      </td>
                    ) : null}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {data && data.meta.total > 0 ? (
          <Pagination
            page={data.meta.page}
            pageSize={data.meta.page_size}
            total={data.meta.total}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size)
              setPage(1)
            }}
          />
        ) : null}
      </div>
    </section>
  )
}

function TableNote({ cols, children, error = false }: { cols: number; children: ReactNode; error?: boolean }) {
  return (
    <tr>
      <td colSpan={cols} className={`px-4 py-8 text-center ${error ? 'text-red-600' : 'text-slate-500'}`}>
        {children}
      </td>
    </tr>
  )
}
