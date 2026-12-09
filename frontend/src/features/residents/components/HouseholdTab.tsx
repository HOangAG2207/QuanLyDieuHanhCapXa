import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
import { Badge } from '../../../components/ui/Badge'
import {
  BulkDeleteBar,
  RowCheckbox,
  SelectAllCheckbox,
} from '../../../components/ui/BulkDeleteBar'
import { runBulkDelete, useBulkSelection } from '../../../lib/bulkDelete'
import { Button } from '../../../components/ui/Button'
import { DatePicker } from '../../../components/ui/DatePicker'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { Pagination } from '../../../components/ui/Pagination'
import { Select } from '../../../components/ui/Select'
import { ApiError } from '../../../lib/apiClient'
import { useAuthStore } from '../../../stores/authStore'
import { toast } from '../../../stores/toastStore'
import {
  useAddHouseholdMember,
  useCreateHousehold,
  useDeleteHousehold,
  useHamlets,
  useHouseholdDetail,
  useHouseholds,
  useRelationshipTypes,
  useRemoveHouseholdMember,
  useResidents,
  useUpdateHousehold,
} from '../api'
import {
  buildInactiveHamletIds,
  filterSelectableHamlets,
  formatHamletDisplayName,
} from '../areaLevels'
import {
  addMemberSchema,
  householdSchema,
  type AddMemberFormValues,
  type HouseholdFormValues,
} from '../schemas'
import type { Household } from '../types'

const PAGE_SIZE = 10

function formatDateVN(isoDate?: string) {
  if (!isoDate) return '—'
  const parts = isoDate.split('-')
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : isoDate
}

export function HouseholdTab() {
  const canCreate = useAuthStore((s) => s.hasPermission('households:create'))
  const canUpdate = useAuthStore((s) => s.hasPermission('households:update'))
  const canDelete = useAuthStore((s) => s.hasPermission('households:delete'))
  const [search, setSearch] = useState('')
  const [hamletFilter, setHamletFilter] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Household | null>(null)
  const [memberHouseholdId, setMemberHouseholdId] = useState<string | null>(null)

  const { data, isPending, isError } = useHouseholds({
    search,
    hamletId: hamletFilter || undefined,
    page,
    pageSize,
  })
  const { data: hamletData } = useHamlets({ page: 1, pageSize: 100 })
  const { data: residentData } = useResidents({ page: 1, pageSize: 100 })
  const { data: relTypes = [] } = useRelationshipTypes()
  const { data: detail, isPending: detailPending } = useHouseholdDetail(memberHouseholdId)

  const createMutation = useCreateHousehold()
  const updateMutation = useUpdateHousehold()
  const deleteMutation = useDeleteHousehold()
  const addMemberMutation = useAddHouseholdMember()
  const removeMemberMutation = useRemoveHouseholdMember()

  const selectableIds = useMemo(() => (data?.data ?? []).map((h) => h.id), [data])
  const selection = useBulkSelection(selectableIds)
  const [bulkDeleting, setBulkDeleting] = useState(false)

  const handleBulkDelete = async () => {
    setBulkDeleting(true)
    try {
      await runBulkDelete(
        selection.selectedIds,
        (id) => deleteMutation.mutateAsync(id),
        'hộ gia đình',
      )
      selection.clear()
    } finally {
      setBulkDeleting(false)
    }
  }

  const form = useForm<HouseholdFormValues>({
    resolver: zodResolver(householdSchema),
    defaultValues: {
      household_code: '',
      hamlet_id: '',
      address_detail: '',
      head_resident_id: '',
      status: 'active',
      note: '',
    },
  })

  const memberForm = useForm<AddMemberFormValues>({
    resolver: zodResolver(addMemberSchema),
    defaultValues: {
      resident_id: '',
      relationship_id: '',
      joined_at: '',
    },
  })

  useEffect(() => {
    if (!modalOpen) return
    if (editing) {
      form.reset({
        household_code: editing.household_code,
        hamlet_id: editing.hamlet_id,
        address_detail: editing.address_detail,
        head_resident_id: editing.head_resident_id ?? '',
        status: editing.status,
        note: editing.note ?? '',
      })
    } else {
      form.reset({
        household_code: '',
        hamlet_id: '',
        address_detail: '',
        head_resident_id: '',
        status: 'active',
        note: '',
      })
    }
  }, [modalOpen, editing, form])

  const openCreate = () => {
    setEditing(null)
    setModalOpen(true)
  }

  const openEdit = (h: Household) => {
    setEditing(h)
    setModalOpen(true)
  }

  const onSubmit = (values: HouseholdFormValues) => {
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values },
        {
          onSuccess: () => {
            toast.success(`Đã cập nhật hộ "${values.household_code}".`)
            setModalOpen(false)
          },
          onError: (err) =>
            toast.error(err instanceof ApiError ? err.message : 'Cập nhật hộ thất bại'),
        },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => {
          toast.success(`Đã thêm hộ gia đình "${values.household_code}".`)
          setModalOpen(false)
        },
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : 'Thêm hộ gia đình thất bại'),
      })
    }
  }

  const handleAddMember = (values: AddMemberFormValues) => {
    if (!memberHouseholdId) return
    addMemberMutation.mutate(
      { householdId: memberHouseholdId, values },
      {
        onSuccess: () => {
          toast.success('Đã thêm thành viên vào hộ.')
          memberForm.reset({
            resident_id: '',
            relationship_id: '',
            joined_at: new Date().toISOString().slice(0, 10),
          })
        },
        onError: (err) =>
          toast.error(
            err instanceof ApiError
              ? err.message
              : 'Không thể thêm thành viên (nhân khẩu có thể đã thuộc hộ khác)',
          ),
      },
    )
  }

  const handleRemoveMember = (memberId: string, name: string) => {
    if (!memberHouseholdId) return
    if (!window.confirm(`Xác nhận cho "${name}" rời hộ gia đình này?`)) return
    removeMemberMutation.mutate(
      { householdId: memberHouseholdId, memberId },
      {
        onSuccess: () => toast.success(`Đã ghi nhận "${name}" rời hộ.`),
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : 'Cập nhật rời hộ thất bại'),
      },
    )
  }

  const handleDelete = (h: Household) => {
    if (!window.confirm(`Bạn có chắc muốn xoá hộ "${h.household_code}"?`)) return
    deleteMutation.mutate(h.id, {
      onSuccess: () => toast.success(`Đã xoá hộ "${h.household_code}".`),
      onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Xoá hộ thất bại'),
    })
  }

  const hamlets = useMemo(() => hamletData?.data ?? [], [hamletData])
  const selectableHamlets = useMemo(
    () => filterSelectableHamlets(hamlets, editing?.hamlet_id),
    [hamlets, editing?.hamlet_id],
  )
  const inactiveHamletIds = useMemo(() => buildInactiveHamletIds(hamlets), [hamlets])
  const residents = residentData?.data ?? []

  const hasActiveFilters = Boolean(search || hamletFilter)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <div className="w-full sm:w-56">
            <Input
              placeholder="Tìm mã hộ, địa chỉ..."
              value={search}
              leftIcon={
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="size-4"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
              }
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
          <div className="w-48">
            <Select
              aria-label="Lọc theo đơn vị hành chính"
              value={hamletFilter}
              onChange={(e) => {
                setHamletFilter(e.target.value)
                setPage(1)
              }}
            >
              <option value="">Tất cả đơn vị hành chính</option>
              {selectableHamlets.map((h) => (
                <option key={h.id} value={h.id}>
                  {formatHamletDisplayName(h.name, h.is_active)}
                </option>
              ))}
            </Select>
          </div>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setHamletFilter('')
                setPage(1)
              }}
              className="inline-flex h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500 bg-white px-3 text-xs font-semibold text-emerald-700 transition-colors hover:border-emerald-600 hover:bg-emerald-50 hover:text-emerald-800"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-3.5"
                aria-hidden="true"
              >
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
              </svg>
              Đặt lại
            </button>
          ) : null}
        </div>

        {canCreate ? (
          <Button onClick={openCreate} className="shrink-0 whitespace-nowrap">
            + Thêm mới
          </Button>
        ) : null}
      </div>

      {canDelete ? (
        <BulkDeleteBar
          count={selection.selectedIds.length}
          deleting={bulkDeleting}
          onClear={selection.clear}
          onDelete={() => void handleBulkDelete()}
        />
      ) : null}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead className="border-b border-slate-200 bg-primary-50/40 text-[13px] font-semibold text-primary-700 uppercase">
              <tr>
                {canDelete ? (
                  <th className="w-11 px-4 py-3 text-center">
                    <SelectAllCheckbox
                      checked={selection.allSelected}
                      indeterminate={selection.someSelected}
                      disabled={selectableIds.length === 0}
                      onChange={selection.toggleAll}
                    />
                  </th>
                ) : null}
                <th className="px-4 py-3">Mã hộ</th>
                <th className="px-4 py-3">Thôn / Địa chỉ</th>
                <th className="px-4 py-3">Chủ hộ</th>
                <th className="px-4 py-3">Số khẩu</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isPending ? (
                <tr>
                  <td colSpan={canDelete ? 7 : 6} className="px-4 py-8 text-center text-slate-500">
                    Đang tải dữ liệu...
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={canDelete ? 7 : 6} className="px-4 py-8 text-center text-red-600">
                    Không tải được danh sách hộ gia đình.
                  </td>
                </tr>
              ) : data.data.length === 0 ? (
                <tr>
                  <td colSpan={canDelete ? 7 : 6} className="px-4 py-8 text-center text-slate-500">
                    Chưa có hộ gia đình nào.
                  </td>
                </tr>
              ) : (
                data.data.map((h) => (
                  <tr
                    key={h.id}
                    className={
                      selection.selectedSet.has(h.id) ? 'bg-primary-50/40' : 'hover:bg-slate-50/70'
                    }
                  >
                    {canDelete ? (
                      <td className="px-4 py-3 text-center">
                        <RowCheckbox
                          checked={selection.selectedSet.has(h.id)}
                          label={`Chọn hộ ${h.household_code}`}
                          onChange={() => selection.toggleOne(h.id)}
                        />
                      </td>
                    ) : null}
                    <td className="px-4 py-3">
                      <code className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[13px] font-semibold text-slate-700">
                        {h.household_code}
                      </code>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">
                        {formatHamletDisplayName(
                          h.hamlet_name,
                          !inactiveHamletIds.has(h.hamlet_id),
                        )}
                      </p>
                      <p className="text-[13px] text-slate-500">{h.address_detail}</p>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {h.head_resident_name ?? <span className="font-normal text-slate-400">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <Badge color="blue">{h.member_count} khẩu</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge color={h.status === 'active' ? 'emerald' : 'red'} dot>
                        {h.status === 'active' ? 'Đang hoạt động' : 'Đã giải thể'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <ActionIconButton
                          icon="members"
                          label="Quản lý thành viên hộ"
                          onClick={() => setMemberHouseholdId(h.id)}
                        />
                        {canUpdate ? (
                          <ActionIconButton
                            icon="edit"
                            label="Sửa hộ gia đình"
                            onClick={() => openEdit(h)}
                          />
                        ) : null}
                        {canDelete ? (
                          <ActionIconButton
                            icon="delete"
                            label="Xoá hộ gia đình"
                            onClick={() => handleDelete(h)}
                          />
                        ) : null}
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

      {/* Create / Edit Household Modal */}
      <Modal
        open={modalOpen}
        title={editing ? 'Cập nhật hộ gia đình' : 'Thêm hộ gia đình mới'}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Mã hộ gia đình *"
              placeholder="VD: HO-001"
              error={form.formState.errors.household_code?.message}
              {...form.register('household_code')}
            />
            <Select
              label="Thôn / Tổ dân phố *"
              error={form.formState.errors.hamlet_id?.message}
              {...form.register('hamlet_id')}
            >
              <option value="">-- Chọn thôn --</option>
              {selectableHamlets.map((h) => (
                <option key={h.id} value={h.id}>
                  {formatHamletDisplayName(h.name, h.is_active)}
                </option>
              ))}
            </Select>
          </div>

          <Input
            label="Địa chỉ chi tiết *"
            placeholder="Số nhà, ngõ, đội..."
            error={form.formState.errors.address_detail?.message}
            {...form.register('address_detail')}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select label="Chủ hộ" {...form.register('head_resident_id')}>
              <option value="">-- Chưa chọn --</option>
              {residents.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.full_name} {r.personal_id ? `(${r.personal_id})` : ''}
                </option>
              ))}
            </Select>
            <Select label="Trạng thái" {...form.register('status')}>
              <option value="active">Đang hoạt động</option>
              <option value="dissolved">Đã giải thể</option>
            </Select>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Huỷ
            </Button>
            <Button type="submit" loading={createMutation.isPending || updateMutation.isPending}>
              {editing ? 'Lưu thay đổi' : 'Tạo hộ'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Household Members Modal */}
      <Modal
        open={Boolean(memberHouseholdId)}
        title={detail ? `Thành viên hộ ${detail.household_code}` : 'Thành viên hộ gia đình'}
        onClose={() => setMemberHouseholdId(null)}
        maxWidthClass="max-w-2xl"
      >
        {detailPending ? (
          <p className="py-4 text-center text-sm text-slate-500">Đang tải danh sách thành viên...</p>
        ) : detail ? (
          <div className="space-y-4">
            <div className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">
              <strong>
                {formatHamletDisplayName(
                  detail.hamlet_name,
                  !inactiveHamletIds.has(detail.hamlet_id),
                )}
              </strong>{' '}
              — {detail.address_detail}
            </div>

            {canUpdate ? (
              <form
                onSubmit={memberForm.handleSubmit(handleAddMember)}
                className="space-y-3 rounded-lg border border-slate-200 p-3"
                noValidate
              >
                <p className="text-xs font-semibold text-slate-700 uppercase">Thêm thành viên vào hộ</p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <Select
                    aria-label="Chọn nhân khẩu"
                    {...memberForm.register('resident_id')}
                  >
                    <option value="">-- Chọn nhân khẩu --</option>
                    {residents
                      .filter((r) => r.status !== 'deceased')
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.full_name} {r.personal_id ? `(${r.personal_id})` : ''}
                        </option>
                      ))}
                  </Select>
                  <Select
                    aria-label="Quan hệ với chủ hộ"
                    {...memberForm.register('relationship_id')}
                  >
                    <option value="">-- Quan hệ chủ hộ --</option>
                    {relTypes.map((rt) => (
                      <option key={rt.id} value={rt.id}>
                        {rt.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="flex items-end justify-between gap-2">
                  <div className="w-44">
                    <Controller
                      control={memberForm.control}
                      name="joined_at"
                      render={({ field }) => (
                        <DatePicker
                          label="Ngày vào hộ"
                          value={field.value}
                          onChange={field.onChange}
                        />
                      )}
                    />
                  </div>
                  <Button type="submit" loading={addMemberMutation.isPending} className="text-xs">
                    + Thêm vào hộ
                  </Button>
                </div>
              </form>
            ) : null}

            {(() => {
              const allMembers = detail.members ?? []
              const currentMembers = allMembers.filter((m) => m.is_current)
              const pastMembers = allMembers.filter((m) => !m.is_current)

              return (
                <div className="space-y-4">
                  <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                    <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-3 py-2">
                      <span className="text-xs font-bold tracking-wider text-primary-700 uppercase">
                        Thành viên hiện tại ({currentMembers.length})
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {currentMembers.length === 0 ? (
                        <p className="px-3 py-5 text-center text-sm text-slate-500">
                          Chưa có thành viên hiện tại trong hộ.
                        </p>
                      ) : (
                        currentMembers.map((m) => (
                          <div
                            key={m.id}
                            className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm"
                          >
                            <div>
                              <p className="font-medium text-slate-900">
                                {m.resident_name}{' '}
                                <span className="rounded bg-primary-50 px-1.5 py-0.5 text-xs font-medium text-primary-700">
                                  {m.relationship_name}
                                </span>
                              </p>
                              <p className="text-xs text-slate-500">
                                {m.personal_id ? `CCCD: ${m.personal_id} • ` : ''}
                                Vào hộ: {formatDateVN(m.joined_at)}
                              </p>
                            </div>
                            {canUpdate ? (
                              <ActionIconButton
                                icon="delete"
                                label="Cho rời hộ"
                                onClick={() => handleRemoveMember(m.id, m.resident_name)}
                              />
                            ) : null}
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {pastMembers.length > 0 ? (
                    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-3 py-2">
                        <span className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                          Lịch sử thành viên đã rời hộ ({pastMembers.length})
                        </span>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {pastMembers.map((m) => (
                          <div
                            key={m.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-sm opacity-80"
                          >
                            <div>
                              <p className="font-medium text-slate-700">
                                {m.resident_name}{' '}
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-normal text-slate-500">
                                  {m.relationship_name}
                                </span>
                              </p>
                              <p className="text-xs text-slate-500">
                                Vào hộ: {formatDateVN(m.joined_at)}
                                {m.left_at ? ` → Rời hộ: ${formatDateVN(m.left_at)}` : ''}
                              </p>
                            </div>
                            <Badge color="slate">Đã rời hộ</Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              )
            })()}
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
