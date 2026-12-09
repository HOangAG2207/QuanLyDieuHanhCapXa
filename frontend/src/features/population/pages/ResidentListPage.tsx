import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
import { Badge } from '../../../components/ui/Badge'
import { BulkDeleteBar, RowCheckbox, SelectAllCheckbox } from '../../../components/ui/BulkDeleteBar'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { Pagination } from '../../../components/ui/Pagination'
import { Select } from '../../../components/ui/Select'
import { ApiError } from '../../../lib/apiClient'
import { runBulkDelete, useBulkSelection } from '../../../lib/bulkDelete'
import { useAuthStore } from '../../../stores/authStore'
import { toast } from '../../../stores/toastStore'
import { useHamlets } from '../../residents/api'
import { buildHamletTreeList, formatHamletOptionLabel } from '../../residents/areaLevels'
import { useDeleteResident, useResidents, useWelfareTypes } from '../api'
import {
  educationLabels,
  entries,
  formatDateVN,
  genderLabels,
  maritalLabels,
  militaryLabels,
  residentStatusColors,
  residentStatusLabels,
} from '../labels'
import type { Resident, ResidentFilters } from '../types'
import { ResidentFormModal } from '../components/ResidentFormModal'
import {
  ListToolbar,
  NoPermission,
  PageHeader,
  StateRow,
  tableCardClass,
  theadClass,
  thClass,
  type ActiveFilter,
} from '../components/common'

type FilterDraft = Omit<ResidentFilters, 'search' | 'minAge' | 'maxAge'> & { minAge?: string; maxAge?: string }

const yesNo: [string, string][] = [
  ['true', 'Có'],
  ['false', 'Không'],
]

export function ResidentListPage() {
  const navigate = useNavigate()
  const canRead = useAuthStore((s) => s.hasPermission('residents:read'))
  const canCreate = useAuthStore((s) => s.hasPermission('residents:create'))
  const canUpdate = useAuthStore((s) => s.hasPermission('residents:update'))
  const canDelete = useAuthStore((s) => s.hasPermission('residents:delete'))

  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<FilterDraft>({ status: 'active' })
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [filterOpen, setFilterOpen] = useState(false)
  const [draft, setDraft] = useState<FilterDraft>({})
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Resident | null>(null)

  const toAge = (v?: string) => (v && v.trim() !== '' && !Number.isNaN(Number(v)) ? Number(v) : undefined)
  const { data, isPending, isError } = useResidents({
    ...filters,
    search,
    minAge: toAge(filters.minAge),
    maxAge: toAge(filters.maxAge),
    page,
    pageSize,
  })
  const { data: hamlets } = useHamlets({ page: 1, pageSize: 100 })
  const hamletTree = useMemo(() => buildHamletTreeList(hamlets?.data ?? []), [hamlets])
  const { data: welfareTypes = [] } = useWelfareTypes()
  const deleteMutation = useDeleteResident()

  const rows = useMemo(() => data?.data ?? [], [data])
  const selection = useBulkSelection(useMemo(() => rows.map((r) => r.id), [rows]))
  const [bulkDeleting, setBulkDeleting] = useState(false)

  if (!canRead) return <NoPermission module="Nhân khẩu" />

  const update = (next: FilterDraft) => {
    setFilters(next)
    setPage(1)
  }
  const drop = (...keys: (keyof FilterDraft)[]) => () => {
    const next = { ...filters }
    for (const k of keys) delete next[k]
    update(next)
  }

  const active: ActiveFilter[] = []
  const push = (key: keyof FilterDraft, label: string | undefined) => {
    if (filters[key] && label) active.push({ key, label, onRemove: drop(key) })
  }
  push('hamletId', `Đơn vị: ${hamlets?.data.find((h) => h.id === filters.hamletId)?.name ?? ''}`)
  push('status', `Trạng thái: ${residentStatusLabels[filters.status as Resident['status']]}`)
  push('gender', `Giới tính: ${genderLabels[filters.gender as Resident['gender']]}`)
  push('educationLevel', `Học vấn: ${educationLabels[filters.educationLevel as keyof typeof educationLabels]}`)
  push('maritalStatus', `Hôn nhân: ${maritalLabels[filters.maritalStatus as keyof typeof maritalLabels]}`)
  push('militaryStatus', `NVQS: ${militaryLabels[filters.militaryStatus as keyof typeof militaryLabels]}`)
  push('welfareTypeId', `Diện: ${welfareTypes.find((w) => w.id === filters.welfareTypeId)?.name ?? ''}`)
  push('isPartyMember', filters.isPartyMember === 'true' ? 'Đảng viên' : 'Không phải Đảng viên')
  push('isYouthUnionMember', filters.isYouthUnionMember === 'true' ? 'Đoàn viên' : 'Không phải Đoàn viên')
  if (filters.minAge || filters.maxAge) {
    active.push({
      key: 'age',
      label: `Tuổi: ${filters.minAge || 0} – ${filters.maxAge || '…'}`,
      onRemove: drop('minAge', 'maxAge'),
    })
  }

  const applyDraft = () => {
    const min = toAge(draft.minAge)
    const max = toAge(draft.maxAge)
    if (min !== undefined && max !== undefined && min > max) {
      toast.error('Tuổi bắt đầu không được lớn hơn tuổi kết thúc.')
      return
    }
    const clean: FilterDraft = {}
    for (const [k, v] of Object.entries(draft)) if (v) clean[k as keyof FilterDraft] = v
    update(clean)
    setFilterOpen(false)
  }

  const handleDelete = (r: Resident) => {
    if (!window.confirm(`Xoá hồ sơ nhân khẩu "${r.full_name}"? Thao tác này không thể hoàn tác.`)) return
    deleteMutation.mutate(r.id, {
      onSuccess: () => toast.success(`Đã xoá nhân khẩu "${r.full_name}".`),
      onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Xoá thất bại'),
    })
  }

  const draftSelect = (key: keyof FilterDraft, label: string, all: string, options: [string, string][]) => (
    <Select label={label} value={draft[key] ?? ''} onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}>
      <option value="">{all}</option>
      {options.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </Select>
  )
  const colSpan = canDelete ? 7 : 6

  return (
    <div className="space-y-5">
      <PageHeader
        title="Quản lý nhân khẩu"
        description="Hồ sơ từng công dân: nhân thân, giấy tờ, học vấn, hôn nhân, nghĩa vụ, an sinh và quan hệ gia đình."
      />

      <ListToolbar
        search={search}
        onSearch={(v) => {
          setSearch(v)
          setPage(1)
        }}
        placeholder="Tìm họ tên, CCCD, số điện thoại..."
        filters={active}
        onOpenFilters={() => {
          setDraft(filters)
          setFilterOpen(true)
        }}
        onReset={() => {
          setSearch('')
          update({})
        }}
        onCreate={
          canCreate
            ? () => {
                setEditing(null)
                setFormOpen(true)
              }
            : undefined
        }
      />

      {canDelete ? (
        <BulkDeleteBar
          count={selection.selectedIds.length}
          deleting={bulkDeleting}
          onClear={selection.clear}
          onDelete={() => {
            setBulkDeleting(true)
            void runBulkDelete(selection.selectedIds, (id) => deleteMutation.mutateAsync(id), 'nhân khẩu')
              .then(() => selection.clear())
              .finally(() => setBulkDeleting(false))
          }}
        />
      ) : null}

      <div className={tableCardClass}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead className={theadClass}>
              <tr>
                {canDelete ? (
                  <th className="w-11 px-4 py-3 text-center">
                    <SelectAllCheckbox
                      checked={selection.allSelected}
                      indeterminate={selection.someSelected}
                      disabled={rows.length === 0}
                      onChange={selection.toggleAll}
                    />
                  </th>
                ) : null}
                <th className={thClass}>Họ và tên</th>
                <th className={thClass}>Số định danh</th>
                <th className={thClass}>Ngày sinh / Giới tính</th>
                <th className={thClass}>Đơn vị địa bàn</th>
                <th className={thClass}>Trạng thái</th>
                <th className={`${thClass} text-right`}>Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isPending ? (
                <StateRow colSpan={colSpan}>Đang tải dữ liệu...</StateRow>
              ) : isError ? (
                <StateRow colSpan={colSpan} error>
                  Không tải được danh sách nhân khẩu.
                </StateRow>
              ) : rows.length === 0 ? (
                <StateRow colSpan={colSpan}>Không có nhân khẩu phù hợp.</StateRow>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className={selection.selectedSet.has(r.id) ? 'bg-primary-50/40' : 'hover:bg-slate-50/70'}>
                    {canDelete ? (
                      <td className="px-4 py-3 text-center">
                        <RowCheckbox
                          checked={selection.selectedSet.has(r.id)}
                          label={`Chọn nhân khẩu ${r.full_name}`}
                          onChange={() => selection.toggleOne(r.id)}
                        />
                      </td>
                    ) : null}
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => navigate(`/residents/${r.id}`)}
                        className="cursor-pointer text-left font-semibold text-slate-900 hover:text-primary-700 hover:underline"
                      >
                        {r.full_name}
                      </button>
                      <div className="mt-0.5 flex flex-wrap gap-1">
                        {r.is_party_member ? <Badge color="red">Đảng viên</Badge> : null}
                        {r.is_youth_union_member ? <Badge color="blue">Đoàn viên</Badge> : null}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {r.personal_id ? (
                        <code className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[13px] font-semibold text-slate-700">
                          {r.personal_id}
                        </code>
                      ) : (
                        <span className="text-[13px] text-slate-400">Chưa cấp</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <p>
                        {formatDateVN(r.date_of_birth)} <span className="text-[13px] text-slate-500">({r.age} tuổi)</span>
                      </p>
                      <p className="text-[13px] text-slate-500">{genderLabels[r.gender]}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{r.hamlet_name ?? '—'}</td>
                    <td className="px-4 py-3">
                      <Badge color={residentStatusColors[r.status]} dot>
                        {residentStatusLabels[r.status]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <ActionIconButton icon="view" label="Xem hồ sơ" onClick={() => navigate(`/residents/${r.id}`)} />
                        {canUpdate ? (
                          <ActionIconButton
                            icon="edit"
                            label="Sửa hồ sơ"
                            onClick={() => {
                              setEditing(r)
                              setFormOpen(true)
                            }}
                          />
                        ) : null}
                        {canDelete ? <ActionIconButton icon="delete" label="Xoá" onClick={() => handleDelete(r)} /> : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {data ? (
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

      <ResidentFormModal
        open={formOpen}
        editing={editing}
        onClose={() => setFormOpen(false)}
        onSaved={(r) => {
          if (!editing) navigate(`/residents/${r.id}`)
        }}
      />

      <Modal open={filterOpen} title="Bộ lọc nhân khẩu" onClose={() => setFilterOpen(false)} maxWidthClass="max-w-2xl">
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs sm:grid-cols-2">
            <div className="sm:col-span-2">
              {draftSelect(
                'hamletId',
                'Đơn vị địa bàn',
                'Tất cả đơn vị',
                hamletTree.map(({ hamlet, depth }) => [hamlet.id, formatHamletOptionLabel(hamlet, depth)]),
              )}
            </div>
            {draftSelect('status', 'Trạng thái', 'Tất cả trạng thái', entries(residentStatusLabels))}
            {draftSelect('gender', 'Giới tính', 'Tất cả', entries(genderLabels))}
            {draftSelect('educationLevel', 'Trình độ học vấn', 'Tất cả', entries(educationLabels))}
            {draftSelect('maritalStatus', 'Tình trạng hôn nhân', 'Tất cả', entries(maritalLabels))}
            {draftSelect('militaryStatus', 'Nghĩa vụ quân sự', 'Tất cả', entries(militaryLabels))}
            {draftSelect(
              'welfareTypeId',
              'Diện chính sách / bảo trợ (đang hưởng)',
              'Tất cả',
              welfareTypes.map((w) => [w.id, w.name]),
            )}
            {draftSelect('isPartyMember', 'Đảng viên', 'Tất cả', yesNo)}
            {draftSelect('isYouthUnionMember', 'Đoàn viên', 'Tất cả', yesNo)}
            <div className="sm:col-span-2">
              <p className="mb-1.5 text-[13px] font-semibold text-slate-700">Độ tuổi</p>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  type="number"
                  min={0}
                  placeholder="Từ tuổi"
                  value={draft.minAge ?? ''}
                  onChange={(e) => setDraft((d) => ({ ...d, minAge: e.target.value }))}
                />
                <Input
                  type="number"
                  min={0}
                  placeholder="Đến tuổi"
                  value={draft.maxAge ?? ''}
                  onChange={(e) => setDraft((d) => ({ ...d, maxAge: e.target.value }))}
                />
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="ghost" onClick={() => setDraft({})}>
              Xoá bộ lọc
            </Button>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={() => setFilterOpen(false)}>
                Huỷ
              </Button>
              <Button type="button" onClick={applyDraft}>
                Áp dụng
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  )
}
