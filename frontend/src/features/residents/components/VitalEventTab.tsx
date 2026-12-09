import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
import {
  BulkDeleteBar,
  RowCheckbox,
  SelectAllCheckbox,
} from '../../../components/ui/BulkDeleteBar'
import { Button } from '../../../components/ui/Button'
import { DatePicker } from '../../../components/ui/DatePicker'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { Pagination } from '../../../components/ui/Pagination'
import { Select } from '../../../components/ui/Select'
import { Textarea } from '../../../components/ui/Textarea'
import { ApiError } from '../../../lib/apiClient'
import { runBulkDelete, useBulkSelection } from '../../../lib/bulkDelete'
import { useAuthStore } from '../../../stores/authStore'
import { toast } from '../../../stores/toastStore'
import {
  useCreatePopulationChange,
  useDeletePopulationChange,
  useEthnicities,
  useHamlets,
  useHouseholdDetail,
  useHouseholds,
  usePopulationChanges,
  useReligions,
  useResidentDetail,
  useResidents,
  useUpdatePopulationChange,
} from '../api'
import {
  buildHamletTreeList,
  filterSelectableHamlets,
  formatHamletOptionLabel,
} from '../areaLevels'
import { populationChangeSchema, type PopulationChangeFormValues } from '../schemas'
import type { PopulationChange } from '../types'

export type VitalEventType = 'birth' | 'death'

const PAGE_SIZE = 10

const EVENT_META: Record<
  VitalEventType,
  {
    noun: string
    createTitle: string
    editTitle: string
    dateColumn: string
    dateLabel: string
    refColumn: string
    refLabel: string
    refPlaceholder: string
    emptyText: string
    notePlaceholder: string
  }
> = {
  birth: {
    noun: 'hồ sơ khai sinh',
    createTitle: 'Đăng ký khai sinh',
    editTitle: 'Cập nhật hồ sơ khai sinh',
    dateColumn: 'Ngày khai sinh',
    dateLabel: 'Ngày đăng ký khai sinh *',
    refColumn: 'Số giấy khai sinh',
    refLabel: 'Số giấy khai sinh',
    refPlaceholder: 'VD: KS-LX-2026-001',
    emptyText: 'Chưa có hồ sơ khai sinh nào.',
    notePlaceholder: 'Nơi sinh, thông tin hộ tịch bổ sung...',
  },
  death: {
    noun: 'hồ sơ khai tử',
    createTitle: 'Đăng ký khai tử (Đóng hồ sơ)',
    editTitle: 'Cập nhật hồ sơ khai tử',
    dateColumn: 'Ngày khai tử',
    dateLabel: 'Ngày mất / Ngày khai tử *',
    refColumn: 'Số giấy khai tử',
    refLabel: 'Số giấy khai tử',
    refPlaceholder: 'VD: KT-LX-2026-001',
    emptyText: 'Chưa có hồ sơ khai tử nào.',
    notePlaceholder: 'Nguyên nhân, nơi mất hoặc ghi chú bổ sung...',
  },
}

function formatDateVN(iso: string) {
  const parts = iso.split('-')
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso
}

export function VitalEventTab({ eventType }: { eventType: VitalEventType }) {
  const canCreate = useAuthStore((s) => s.hasPermission('population_changes:create'))
  const canUpdate = useAuthStore((s) => s.hasPermission('population_changes:update'))
  const canDelete = useAuthStore((s) => s.hasPermission('population_changes:delete'))
  const hasRowActions = canUpdate || canDelete
  const meta = EVENT_META[eventType]

  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<PopulationChange | null>(null)

  // Birth linked-creation mode states
  const [birthMode, setBirthMode] = useState<'new_resident' | 'existing_resident'>('new_resident')
  const [newFullName, setNewFullName] = useState('')
  const [newDob, setNewDob] = useState('')
  const [newGender, setNewGender] = useState<'male' | 'female'>('male')
  const [newPersonalId, setNewPersonalId] = useState('')
  const [newHamletId, setNewHamletId] = useState('')
  const [newEthnicityId, setNewEthnicityId] = useState('')
  const [newReligionId, setNewReligionId] = useState('')
  const [newHometown, setNewHometown] = useState('Tỉnh An Giang')
  const [newFatherId, setNewFatherId] = useState('')
  const [newMotherId, setNewMotherId] = useState('')
  const [registerPermanent, setRegisterPermanent] = useState(true)
  const [birthFormError, setBirthFormError] = useState('')

  // Death cascade state: new household head selection when deceased was household head
  const [newHeadResidentId, setNewHeadResidentId] = useState('')

  const { data, isPending, isError } = usePopulationChanges({
    search,
    changeType: eventType,
    page,
    pageSize,
  })
  const { data: residentData } = useResidents({ page: 1, pageSize: 200 })
  const { data: householdData } = useHouseholds({ page: 1, pageSize: 200 })
  const { data: hamletsData } = useHamlets({ page: 1, pageSize: 200 })
  const { data: ethnicities = [] } = useEthnicities()
  const { data: religions = [] } = useReligions()

  const activeHamletTree = useMemo(
    () => buildHamletTreeList(filterSelectableHamlets(hamletsData?.data ?? [])),
    [hamletsData],
  )
  const allResidents = useMemo(() => residentData?.data ?? [], [residentData])
  const fatherOptions = useMemo(
    () => allResidents.filter((r) => r.gender === 'male'),
    [allResidents],
  )
  const motherOptions = useMemo(
    () => allResidents.filter((r) => r.gender === 'female'),
    [allResidents],
  )
  const livingResidents = useMemo(
    () => allResidents.filter((r) => r.status !== 'deceased'),
    [allResidents],
  )
  const households = useMemo(() => householdData?.data ?? [], [householdData])
  const activeHouseholds = useMemo(
    () => households.filter((h) => h.status === 'active'),
    [households],
  )

  const createMutation = useCreatePopulationChange()
  const updateMutation = useUpdatePopulationChange()
  const deleteMutation = useDeletePopulationChange()

  const selectableIds = useMemo(() => (data?.data ?? []).map((item) => item.id), [data])
  const selection = useBulkSelection(selectableIds)
  const [bulkDeleting, setBulkDeleting] = useState(false)

  const handleBulkDelete = async () => {
    setBulkDeleting(true)
    try {
      await runBulkDelete(
        selection.selectedIds,
        (id) => deleteMutation.mutateAsync(id),
        meta.noun,
      )
      selection.clear()
    } finally {
      setBulkDeleting(false)
    }
  }

  const form = useForm<PopulationChangeFormValues>({
    resolver: zodResolver(populationChangeSchema),
    defaultValues: {
      resident_id: '',
      household_id: '',
      change_type: eventType,
      effective_date: '',
      reference_no: '',
      note: '',
    },
  })

  const watchedResidentId = useWatch({ control: form.control, name: 'resident_id' })
  const watchedHouseholdId = useWatch({ control: form.control, name: 'household_id' })

  // Load detail for Death preview (active residences + household head status)
  const shouldInspectDeath =
    modalOpen && !editing && eventType === 'death' && Boolean(watchedResidentId)
  const { data: deathResidentDetail } = useResidentDetail(
    shouldInspectDeath ? watchedResidentId : undefined,
  )
  const deathHouseholdId = deathResidentDetail?.current_household?.household_id ?? null
  const { data: deathHouseholdDetail } = useHouseholdDetail(
    shouldInspectDeath ? deathHouseholdId : null,
  )

  const isDeceasedHead =
    Boolean(deathHouseholdDetail) &&
    deathHouseholdDetail?.head_resident_id === watchedResidentId &&
    deathHouseholdDetail?.status === 'active'

  const remainingHouseholdMembers = useMemo(() => {
    if (!deathHouseholdDetail?.members) return []
    return deathHouseholdDetail.members.filter(
      (m) => m.is_current && m.resident_id !== watchedResidentId,
    )
  }, [deathHouseholdDetail, watchedResidentId])

  const activeResidencesCount = useMemo(
    () => (deathResidentDetail?.residences ?? []).filter((r) => r.status === 'active').length,
    [deathResidentDetail],
  )

  // Auto-fill household when selecting a resident for Death
  useEffect(() => {
    if (shouldInspectDeath && deathHouseholdId && !watchedHouseholdId) {
      form.setValue('household_id', deathHouseholdId)
    }
  }, [shouldInspectDeath, deathHouseholdId, watchedHouseholdId, form])

  const openCreate = () => {
    const todayIso = new Date().toISOString().slice(0, 10)
    setEditing(null)
    form.reset({
      resident_id: '',
      household_id: '',
      change_type: eventType,
      effective_date: todayIso,
      reference_no: '',
      note: '',
    })
    setBirthMode('new_resident')
    setNewFullName('')
    setNewDob(todayIso)
    setNewGender('male')
    setNewPersonalId('')
    setNewHamletId('')
    setNewEthnicityId('')
    setNewReligionId('')
    setNewHometown('Tỉnh An Giang')
    setNewFatherId('')
    setNewMotherId('')
    setRegisterPermanent(true)
    setBirthFormError('')
    setNewHeadResidentId('')
    setModalOpen(true)
  }

  const openEdit = (item: PopulationChange) => {
    setEditing(item)
    form.reset({
      resident_id: item.resident_id,
      household_id: item.household_id ?? '',
      change_type: item.change_type,
      effective_date: item.effective_date,
      reference_no: item.reference_no ?? '',
      note: item.note ?? '',
    })
    setModalOpen(true)
  }

  const submitLinkedBirth = () => {
    setBirthFormError('')
    const trimmedName = newFullName.trim()
    const trimmedPid = newPersonalId.trim()
    const effDate = form.getValues('effective_date')
    const hhId = form.getValues('household_id') || ''
    const refNo = form.getValues('reference_no') || ''
    const note = form.getValues('note') || ''

    if (trimmedName.length < 2) {
      setBirthFormError('Vui lòng nhập họ và tên trẻ (tối thiểu 2 ký tự).')
      return
    }
    if (!newDob) {
      setBirthFormError('Vui lòng chọn ngày sinh.')
      return
    }
    if (trimmedPid && !/^[0-9]{12}$/.test(trimmedPid)) {
      setBirthFormError('Số định danh cá nhân phải gồm đúng 12 chữ số (hoặc để trống).')
      return
    }
    if (!newHamletId) {
      setBirthFormError('Vui lòng chọn đơn vị hành chính quản lý.')
      return
    }
    if (registerPermanent && !hhId) {
      setBirthFormError('Vui lòng chọn Hộ gia đình để liên thông nhập hộ & đăng ký thường trú.')
      return
    }

    createMutation.mutate(
      {
        change_type: 'birth',
        effective_date: effDate || newDob,
        household_id: hhId || undefined,
        reference_no: refNo || undefined,
        note: note || undefined,
        register_permanent: registerPermanent,
        new_resident: {
          hamlet_id: newHamletId,
          personal_id: trimmedPid || undefined,
          full_name: trimmedName,
          date_of_birth: newDob,
          gender: newGender,
          ethnicity_id: newEthnicityId || undefined,
          religion_id: newReligionId || undefined,
          hometown: newHometown.trim() || undefined,
          occupation: 'Trẻ sơ sinh',
          father_resident_id: newFatherId || undefined,
          mother_resident_id: newMotherId || undefined,
          note: note || undefined,
        },
      },
      {
        onSuccess: () => {
          toast.success(
            registerPermanent
              ? `Đã đăng ký khai sinh liên thông (tạo nhân khẩu, nhập hộ & thường trú) cho "${trimmedName}".`
              : `Đã đăng ký khai sinh và tạo hồ sơ nhân khẩu "${trimmedName}".`,
          )
          setModalOpen(false)
        },
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : 'Đăng ký khai sinh thất bại'),
      },
    )
  }

  const onSubmit = (values: PopulationChangeFormValues) => {
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values: { ...values, change_type: eventType } },
        {
          onSuccess: () => {
            toast.success(`Đã cập nhật ${meta.noun}.`)
            setModalOpen(false)
          },
          onError: (err) =>
            toast.error(err instanceof ApiError ? err.message : 'Cập nhật thất bại'),
        },
      )
    } else {
      createMutation.mutate(
        {
          ...values,
          change_type: eventType,
          new_head_resident_id:
            eventType === 'death' && isDeceasedHead && newHeadResidentId
              ? newHeadResidentId
              : undefined,
        },
        {
          onSuccess: () => {
            toast.success(
              eventType === 'death'
                ? 'Đã đăng ký khai tử và tự động đóng hồ sơ cư trú / hộ gia đình.'
                : `Đã ghi nhận ${meta.noun}.`,
            )
            setModalOpen(false)
          },
          onError: (err) =>
            toast.error(err instanceof ApiError ? err.message : 'Thêm mới thất bại'),
        },
      )
    }
  }

  const handleDelete = (item: PopulationChange) => {
    if (!window.confirm(`Bạn có chắc muốn xoá ${meta.noun} của "${item.resident_name}"?`)) return
    deleteMutation.mutate(item.id, {
      onSuccess: () => toast.success(`Đã xoá ${meta.noun}.`),
      onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Xoá thất bại'),
    })
  }

  const colSpan = (canDelete ? 1 : 0) + (hasRowActions ? 6 : 5)
  const isLinkedBirthCreate = !editing && eventType === 'birth' && birthMode === 'new_resident'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <div className="w-full sm:w-72">
            <Input
              placeholder="Tìm họ tên, CCCD, số giấy tờ..."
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

          {search ? (
            <button
              type="button"
              onClick={() => {
                setSearch('')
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
                <th className="px-4 py-3">Nhân khẩu</th>
                <th className="px-4 py-3">{meta.dateColumn}</th>
                <th className="px-4 py-3">{meta.refColumn}</th>
                <th className="px-4 py-3">Hộ gia đình</th>
                <th className="px-4 py-3">Ghi chú</th>
                {hasRowActions ? <th className="px-4 py-3 text-right">Thao tác</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isPending ? (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center text-slate-500">
                    Đang tải dữ liệu...
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center text-red-600">
                    Không tải được danh sách {meta.noun}.
                  </td>
                </tr>
              ) : data.data.length === 0 ? (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center text-slate-500">
                    {meta.emptyText}
                  </td>
                </tr>
              ) : (
                data.data.map((item) => (
                  <tr
                    key={item.id}
                    className={
                      selection.selectedSet.has(item.id)
                        ? 'bg-primary-50/40'
                        : 'hover:bg-slate-50/70'
                    }
                  >
                    {canDelete ? (
                      <td className="px-4 py-3 text-center">
                        <RowCheckbox
                          checked={selection.selectedSet.has(item.id)}
                          label={`Chọn ${meta.noun} ${item.resident_name}`}
                          onChange={() => selection.toggleOne(item.id)}
                        />
                      </td>
                    ) : null}
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{item.resident_name}</p>
                      <p className="font-mono text-xs text-slate-500">
                        {item.personal_id ?? 'Chưa cấp CCCD'}
                      </p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                      {formatDateVN(item.effective_date)}
                    </td>
                    <td className="px-4 py-3">
                      {item.reference_no ? (
                        <code className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[13px] text-slate-700">
                          {item.reference_no}
                        </code>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{item.household_code ?? '—'}</td>
                    <td className="max-w-xs truncate px-4 py-3 text-slate-600">
                      {item.note ?? '—'}
                    </td>
                    {hasRowActions ? (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canUpdate ? (
                            <ActionIconButton
                              icon="edit"
                              label={`Sửa ${meta.noun}`}
                              onClick={() => openEdit(item)}
                            />
                          ) : null}
                          {canDelete ? (
                            <ActionIconButton
                              icon="delete"
                              label={`Xoá ${meta.noun}`}
                              onClick={() => handleDelete(item)}
                            />
                          ) : null}
                        </div>
                      </td>
                    ) : null}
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

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        title={editing ? meta.editTitle : meta.createTitle}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        {/* Mode Switcher for Birth Creation */}
        {!editing && eventType === 'birth' ? (
          <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-100/80 p-1">
            <button
              type="button"
              onClick={() => {
                setBirthMode('new_resident')
                setBirthFormError('')
              }}
              className={`cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                birthMode === 'new_resident'
                  ? 'bg-white text-primary-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tạo nhân khẩu mới (Liên thông)
            </button>
            <button
              type="button"
              onClick={() => {
                setBirthMode('existing_resident')
                setBirthFormError('')
              }}
              className={`cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                birthMode === 'existing_resident'
                  ? 'bg-white text-primary-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Gắn nhân khẩu đã có
            </button>
          </div>
        ) : null}

        {isLinkedBirthCreate ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-800">
              <strong>Khai sinh là điểm bắt đầu:</strong> Tạo hồ sơ nhân khẩu mới, lập quan hệ Cha –
              Mẹ thật và tuỳ chọn liên thông nhập Hộ gia đình + đăng ký Thường trú trong 1 lần.
            </div>

            {birthFormError ? (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {birthFormError}
              </div>
            ) : null}

            <div className="space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
              <p className="text-xs font-bold tracking-wider text-primary-700 uppercase">
                1. Thông tin trẻ được khai sinh
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Họ và tên trẻ *"
                  placeholder="Nhập họ tên đầy đủ"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                />
                <Input
                  label="Số định danh cá nhân (12 số)"
                  placeholder="Để trống nếu chưa cấp"
                  maxLength={12}
                  value={newPersonalId}
                  onChange={(e) => setNewPersonalId(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <DatePicker label="Ngày sinh *" value={newDob} onChange={setNewDob} />
                <div>
                  <span className="mb-1 block text-sm font-medium text-slate-700">Giới tính *</span>
                  <div className="flex h-[38px] items-center gap-6 rounded-lg border border-slate-300 bg-white px-3.5">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                      <input
                        type="radio"
                        name="birth_gender"
                        checked={newGender === 'male'}
                        onChange={() => setNewGender('male')}
                        className="size-4 accent-primary-600"
                      />
                      <span>Nam</span>
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                      <input
                        type="radio"
                        name="birth_gender"
                        checked={newGender === 'female'}
                        onChange={() => setNewGender('female')}
                        className="size-4 accent-primary-600"
                      />
                      <span>Nữ</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Select
                  label="Đơn vị hành chính *"
                  value={newHamletId}
                  onChange={(e) => setNewHamletId(e.target.value)}
                >
                  <option value="">-- Chọn đơn vị hành chính --</option>
                  {activeHamletTree.map(({ hamlet: h, depth }) => (
                    <option key={h.id} value={h.id}>
                      {formatHamletOptionLabel(h, depth)}
                    </option>
                  ))}
                </Select>
                <Input
                  label="Quê quán"
                  value={newHometown}
                  onChange={(e) => setNewHometown(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Select
                  label="Dân tộc"
                  value={newEthnicityId}
                  onChange={(e) => setNewEthnicityId(e.target.value)}
                >
                  <option value="">-- Chọn dân tộc --</option>
                  {ethnicities.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </Select>
                <Select
                  label="Tôn giáo"
                  value={newReligionId}
                  onChange={(e) => setNewReligionId(e.target.value)}
                >
                  <option value="">-- Chọn tôn giáo --</option>
                  {religions.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
              <p className="text-xs font-bold tracking-wider text-primary-700 uppercase">
                2. Quan hệ Cha – Mẹ (Hộ tịch)
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Select
                  label="Cha"
                  value={newFatherId}
                  onChange={(e) => setNewFatherId(e.target.value)}
                >
                  <option value="">-- Chọn hồ sơ Cha --</option>
                  {fatherOptions.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.full_name} {r.personal_id ? `(${r.personal_id})` : ''}
                    </option>
                  ))}
                </Select>
                <Select
                  label="Mẹ"
                  value={newMotherId}
                  onChange={(e) => setNewMotherId(e.target.value)}
                >
                  <option value="">-- Chọn hồ sơ Mẹ --</option>
                  {motherOptions.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.full_name} {r.personal_id ? `(${r.personal_id})` : ''}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
              <p className="text-xs font-bold tracking-wider text-primary-700 uppercase">
                3. Giấy khai sinh &amp; Liên thông Cư trú
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Controller
                  control={form.control}
                  name="effective_date"
                  render={({ field }) => (
                    <DatePicker
                      label={meta.dateLabel}
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
                <Input
                  label={meta.refLabel}
                  placeholder={meta.refPlaceholder}
                  {...form.register('reference_no')}
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-primary-200/80 bg-primary-50/40 px-3 py-2 text-xs font-semibold text-primary-900">
                <input
                  type="checkbox"
                  checked={registerPermanent}
                  onChange={(e) => setRegisterPermanent(e.target.checked)}
                  className="size-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                />
                Liên thông nhập Hộ gia đình &amp; đăng ký Thường trú theo địa chỉ hộ
              </label>

              <Select
                label={registerPermanent ? 'Hộ gia đình nhập vào *' : 'Hộ gia đình liên quan'}
                value={watchedHouseholdId ?? ''}
                onChange={(e) => {
                  const nextId = e.target.value
                  form.setValue('household_id', nextId)
                  if (nextId && !newHamletId) {
                    const hh = activeHouseholds.find((h) => h.id === nextId)
                    if (hh) setNewHamletId(hh.hamlet_id)
                  }
                }}
              >
                <option value="">-- Chọn hộ gia đình --</option>
                {activeHouseholds.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.household_code} — {h.address_detail}
                  </option>
                ))}
              </Select>

              <Textarea
                label="Ghi chú"
                rows={2}
                placeholder={meta.notePlaceholder}
                {...form.register('note')}
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
                Huỷ
              </Button>
              <Button
                type="button"
                loading={createMutation.isPending}
                onClick={submitLinkedBirth}
              >
                Đăng ký khai sinh liên thông
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
              <p className="text-xs font-bold tracking-wider text-primary-700 uppercase">
                Thông tin hồ sơ
              </p>

              <Select
                label="Nhân khẩu *"
                disabled={Boolean(editing)}
                error={form.formState.errors.resident_id?.message}
                {...form.register('resident_id')}
              >
                <option value="">-- Chọn nhân khẩu --</option>
                {(editing || eventType === 'birth' ? allResidents : livingResidents).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.full_name} {r.personal_id ? `(${r.personal_id})` : ''}
                  </option>
                ))}
              </Select>

              {/* Death cascade impact preview */}
              {shouldInspectDeath && deathResidentDetail ? (
                <div className="space-y-2.5 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-900">
                  <p className="font-bold text-amber-900">
                    Tác động đóng hồ sơ tự động khi xác nhận khai tử:
                  </p>
                  <ul className="list-disc space-y-1 pl-4">
                    <li>
                      Không xoá dữ liệu: hồ sơ <strong>{deathResidentDetail.full_name}</strong>{' '}
                      chuyển sang trạng thái <strong>Đã mất</strong> và lưu ngày mất.
                    </li>
                    <li>
                      Đóng <strong>{activeResidencesCount}</strong> đăng ký cư trú đang hiệu lực
                      (nếu có).
                    </li>
                    {deathResidentDetail.current_household ? (
                      <li>
                        Đóng dòng thành viên tại hộ{' '}
                        <strong>{deathResidentDetail.current_household.household_code}</strong> (giữ
                        lịch sử ngày vào – ngày ra).
                      </li>
                    ) : null}
                  </ul>

                  {isDeceasedHead ? (
                    <div className="mt-2 rounded-lg border border-amber-300 bg-white p-3">
                      <p className="mb-2 font-semibold text-red-700">
                        Nhân khẩu này đang là Chủ hộ của {deathHouseholdDetail?.household_code}:
                      </p>
                      {remainingHouseholdMembers.length > 0 ? (
                        <Select
                          label="Chọn Chủ hộ mới để chuyển giao ngay"
                          value={newHeadResidentId}
                          onChange={(e) => setNewHeadResidentId(e.target.value)}
                        >
                          <option value="">-- Để trống (chưa chỉ định chủ hộ mới) --</option>
                          {remainingHouseholdMembers.map((m) => (
                            <option key={m.resident_id} value={m.resident_id}>
                              {m.resident_name} ({m.relationship_name})
                            </option>
                          ))}
                        </Select>
                      ) : (
                        <p className="text-xs text-slate-600">
                          Hộ không còn thành viên nào khác — hộ sẽ tự động chuyển sang trạng thái{' '}
                          <strong>Đã giải thể</strong>.
                        </p>
                      )}
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Controller
                  control={form.control}
                  name="effective_date"
                  render={({ field }) => (
                    <DatePicker
                      label={meta.dateLabel}
                      value={field.value}
                      onChange={field.onChange}
                      error={form.formState.errors.effective_date?.message}
                    />
                  )}
                />
                <Input
                  label={meta.refLabel}
                  placeholder={meta.refPlaceholder}
                  {...form.register('reference_no')}
                />
              </div>

              <Select label="Hộ gia đình liên quan" {...form.register('household_id')}>
                <option value="">-- Không gắn hộ --</option>
                {households.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.household_code} — {h.address_detail}
                  </option>
                ))}
              </Select>

              <Textarea
                label="Ghi chú"
                rows={3}
                placeholder={meta.notePlaceholder}
                {...form.register('note')}
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
                Huỷ
              </Button>
              <Button type="submit" loading={createMutation.isPending || updateMutation.isPending}>
                {editing ? 'Lưu thay đổi' : 'Lưu hồ sơ'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
