import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
import { Badge } from '../../../components/ui/Badge'
import { DatePicker } from '../../../components/ui/DatePicker'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { Pagination } from '../../../components/ui/Pagination'
import { Select } from '../../../components/ui/Select'
import { Textarea } from '../../../components/ui/Textarea'
import { ApiError } from '../../../lib/apiClient'
import { useAuthStore } from '../../../stores/authStore'
import { toast } from '../../../stores/toastStore'
import { useDeletePopulationChange, useHouseholds, usePopulationChanges, useSavePopulationChange } from '../api'
import { changeTypeColors, changeTypeLabels, entries, formatDateVN, nullable, todayISO } from '../labels'
import type { ChangeType, PopulationChange } from '../types'
import {
  ChoiceCards,
  FormActions,
  ListToolbar,
  NoPermission,
  PageHeader,
  Section,
  StateRow,
  tableCardClass,
  theadClass,
  thClass,
  type ActiveFilter,
} from '../components/common'
import { ResidentPicker } from '../components/ResidentPicker'

const effectHints: Record<ChangeType, string> = {
  move_in:
    'Ghi nhận người chuyển đến. Nếu nhân khẩu đang ở trạng thái “Đã chuyển đi”, hệ thống chuyển lại thành “Đang sinh sống”. Sau đó hãy đăng ký cư trú và thêm vào hộ.',
  move_out:
    'Nhân khẩu chuyển sang “Đã chuyển đi”, các đăng ký cư trú còn hiệu lực bị huỷ và rời khỏi hộ. Chủ hộ còn thành viên khác phải đổi chủ hộ trước.',
  split_household: 'Ghi nhận việc tách khỏi hộ cũ để lập hộ mới (cập nhật hộ và thành viên ở mục Hộ gia đình).',
  merge_household: 'Ghi nhận việc nhập vào một hộ khác (cập nhật thành viên ở mục Hộ gia đình).',
}

export function PopulationChangePage() {
  const canRead = useAuthStore((s) => s.hasPermission('population_changes:read'))
  const canCreate = useAuthStore((s) => s.hasPermission('population_changes:create'))
  const canUpdate = useAuthStore((s) => s.hasPermission('population_changes:update'))
  const canDelete = useAuthStore((s) => s.hasPermission('population_changes:delete'))

  const [search, setSearch] = useState('')
  const [changeType, setChangeType] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<PopulationChange | null>(null)

  const { data, isPending, isError } = usePopulationChanges({ search, changeType, fromDate, toDate, page, pageSize })
  const remove = useDeletePopulationChange()

  if (!canRead) return <NoPermission module="Biến động dân cư" />

  const active: ActiveFilter[] = []
  if (changeType) active.push({ key: 'type', label: changeTypeLabels[changeType as ChangeType], onRemove: () => setChangeType('') })
  if (fromDate || toDate)
    active.push({
      key: 'date',
      label: `Ngày: ${fromDate ? formatDateVN(fromDate) : '…'} – ${toDate ? formatDateVN(toDate) : '…'}`,
      onRemove: () => {
        setFromDate('')
        setToDate('')
      },
    })

  const onDelete = (c: PopulationChange) => {
    const extra = c.change_type === 'move_out' ? ' Trạng thái nhân khẩu sẽ được khôi phục (cư trú và hộ cần đăng ký lại).' : ''
    if (!window.confirm(`Xoá biến động "${changeTypeLabels[c.change_type]}" của ${c.resident_name}?${extra}`)) return
    remove.mutate(c.id, {
      onSuccess: () => toast.success('Đã xoá biến động.'),
      onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Xoá thất bại'),
    })
  }
  const rows = data?.data ?? []

  return (
    <div className="space-y-5">
      <PageHeader
        title="Biến động dân cư"
        description="Chuyển đến, chuyển đi, tách hộ, nhập hộ. Khai sinh và khai tử được ghi nhận ở phân hệ Tư pháp – Hộ tịch."
      />

      <ListToolbar
        search={search}
        onSearch={(v) => {
          setSearch(v)
          setPage(1)
        }}
        placeholder="Tìm họ tên, CCCD, số hồ sơ, nơi đi/đến..."
        filters={active}
        onReset={() => {
          setSearch('')
          setChangeType('')
          setFromDate('')
          setToDate('')
          setPage(1)
        }}
        onCreate={
          canCreate
            ? () => {
                setEditing(null)
                setFormOpen(true)
              }
            : undefined
        }
        createLabel="+ Ghi nhận biến động"
        extra={
          <>
            <div className="w-40">
              <Select
                value={changeType}
                onChange={(e) => {
                  setChangeType(e.target.value)
                  setPage(1)
                }}
              >
                <option value="">Mọi loại</option>
                {entries(changeTypeLabels).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-40">
              <DatePicker value={fromDate} onChange={setFromDate} placeholder="Từ ngày" />
            </div>
            <div className="w-40">
              <DatePicker value={toDate} onChange={setToDate} placeholder="Đến ngày" />
            </div>
          </>
        }
      />

      <div className={tableCardClass}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead className={theadClass}>
              <tr>
                <th className={thClass}>Ngày</th>
                <th className={thClass}>Loại</th>
                <th className={thClass}>Nhân khẩu</th>
                <th className={thClass}>Nơi đi / đến · Hộ</th>
                <th className={thClass}>Số hồ sơ / Ghi chú</th>
                <th className={`${thClass} text-right`}>Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isPending ? (
                <StateRow colSpan={6}>Đang tải dữ liệu...</StateRow>
              ) : isError ? (
                <StateRow colSpan={6} error>
                  Không tải được danh sách biến động.
                </StateRow>
              ) : rows.length === 0 ? (
                <StateRow colSpan={6}>Chưa có biến động phù hợp.</StateRow>
              ) : (
                rows.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-700">{formatDateVN(c.effective_date)}</td>
                    <td className="px-4 py-3">
                      <Badge color={changeTypeColors[c.change_type]}>{changeTypeLabels[c.change_type]}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Link to={`/residents/${c.resident_id}`} className="font-semibold text-slate-900 hover:text-primary-700 hover:underline">
                        {c.resident_name}
                      </Link>
                      {c.personal_id ? <p className="font-mono text-[13px] text-slate-500">{c.personal_id}</p> : null}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <p>{c.place ?? '—'}</p>
                      {c.household_code ? <p className="text-[13px] text-slate-500">Hộ {c.household_code}</p> : null}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {c.reference_no ? <p className="font-mono text-[13px]">{c.reference_no}</p> : null}
                      {c.note ? <p className="text-[13px] text-slate-500">{c.note}</p> : null}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {canUpdate ? (
                          <ActionIconButton
                            icon="edit"
                            label="Sửa biến động"
                            onClick={() => {
                              setEditing(c)
                              setFormOpen(true)
                            }}
                          />
                        ) : null}
                        {canDelete ? <ActionIconButton icon="delete" label="Xoá biến động" onClick={() => onDelete(c)} /> : null}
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

      <Modal open={formOpen} title={editing ? 'Cập nhật biến động' : 'Ghi nhận biến động dân cư'} onClose={() => setFormOpen(false)} maxWidthClass="max-w-2xl">
        {formOpen ? <ChangeForm key={editing?.id ?? 'new'} editing={editing} onClose={() => setFormOpen(false)} /> : null}
      </Modal>
    </div>
  )
}

function ChangeForm({ editing, onClose }: { editing: PopulationChange | null; onClose: () => void }) {
  const save = useSavePopulationChange()
  const [type, setType] = useState<ChangeType>(editing?.change_type ?? 'move_in')
  const [residentId, setResidentId] = useState(editing?.resident_id ?? '')
  const [householdId, setHouseholdId] = useState(editing?.household_id ?? '')
  const [date, setDate] = useState(editing?.effective_date ?? todayISO())
  const [place, setPlace] = useState(editing?.place ?? '')
  const [referenceNo, setReferenceNo] = useState(editing?.reference_no ?? '')
  const [note, setNote] = useState(editing?.note ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const { data: households } = useHouseholds({ status: 'active', page: 1, pageSize: 100 })
  const needsPlace = type === 'move_in' || type === 'move_out'

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found: Record<string, string> = {}
    if (!editing && !residentId) found.resident = 'Vui lòng chọn nhân khẩu'
    if (!date) found.date = 'Vui lòng chọn ngày biến động'
    else if (date > todayISO()) found.date = 'Ngày biến động không được ở tương lai'
    if (needsPlace && !place.trim()) found.place = type === 'move_in' ? 'Nhập nơi chuyển đến từ' : 'Nhập nơi chuyển đi đến'
    setErrors(found)
    if (Object.keys(found).length > 0) return

    save.mutate(
      {
        id: editing?.id,
        body: {
          resident_id: editing ? undefined : residentId,
          household_id: nullable(householdId),
          change_type: type,
          effective_date: date,
          place: nullable(place),
          reference_no: nullable(referenceNo),
          note: nullable(note),
        },
      },
      {
        onSuccess: () => {
          toast.success(editing ? 'Đã cập nhật biến động.' : `Đã ghi nhận ${changeTypeLabels[type].toLowerCase()}.`)
          onClose()
        },
        onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Lưu biến động thất bại'),
      },
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Section title="Loại biến động">
        {editing ? (
          <Badge color={changeTypeColors[type]}>{changeTypeLabels[type]}</Badge>
        ) : (
          <ChoiceCards label="Loại" required value={type} options={entries(changeTypeLabels)} onChange={setType} />
        )}
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{effectHints[type]}</p>
      </Section>
      <Section title="Thông tin" accent="indigo">
        {editing ? (
          <p className="text-sm">
            Nhân khẩu: <strong>{editing.resident_name}</strong>
          </p>
        ) : (
          <ResidentPicker
            label="Nhân khẩu"
            required
            status={type === 'move_in' ? undefined : 'active'}
            value={residentId}
            error={errors.resident}
            onChange={(id) => setResidentId(id)}
          />
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <DatePicker label="Ngày biến động *" value={date} onChange={setDate} error={errors.date} />
          <Input label="Số hồ sơ / giấy tờ" value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} />
        </div>
        {needsPlace ? (
          <Input
            label={type === 'move_in' ? 'Chuyển đến từ *' : 'Chuyển đi đến *'}
            placeholder="Xã/Phường, Tỉnh/Thành phố"
            value={place}
            error={errors.place}
            onChange={(e) => setPlace(e.target.value)}
          />
        ) : null}
        <Select label="Hộ gia đình liên quan" value={householdId} onChange={(e) => setHouseholdId(e.target.value)}>
          <option value="">-- Không --</option>
          {(households?.data ?? []).map((h) => (
            <option key={h.id} value={h.id}>
              {h.household_code} — {h.head_resident_name ?? 'chưa có chủ hộ'}
            </option>
          ))}
        </Select>
        <Textarea label="Ghi chú" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </Section>
      <FormActions onCancel={onClose} submitLabel={editing ? 'Lưu thay đổi' : 'Ghi nhận'} loading={save.isPending} />
    </form>
  )
}
