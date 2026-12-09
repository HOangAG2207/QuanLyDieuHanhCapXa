import { useMemo, useState, type FormEvent } from 'react'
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
import { useHamlets } from '../../residents/api'
import { buildHamletTreeList, formatHamletOptionLabel } from '../../residents/areaLevels'
import { CascadingAreaSelect } from '../../residents/components/CascadingAreaSelect'
import { useDashboardStats } from '../../system/api'
import { useDeleteResidence, useHouseholds, useResidences, useSaveResidence } from '../api'
import { formatDateVN, nullable, residenceBadge, residenceTypeLabels, todayISO } from '../labels'
import type { Residence, ResidenceStatus, ResidenceType } from '../types'
import {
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

const statusLabels: Record<ResidenceStatus, string> = {
  active: 'Còn hiệu lực',
  expired: 'Hết hạn',
  cancelled: 'Đã huỷ',
}

const tabHints: Record<ResidenceType, string> = {
  permanent: 'Đăng ký thường trú không thời hạn; mỗi người chỉ có một nơi thường trú còn hiệu lực.',
  temporary: 'Tạm trú có thời hạn từ 30 ngày đến 2 năm; danh sách đánh dấu đăng ký sắp hết hạn trong 15 ngày.',
  temporary_absence: 'Khai báo tạm vắng khỏi nơi cư trú, có hoặc chưa xác định ngày trở về.',
}

export function ResidencePage() {
  const canRead = useAuthStore((s) => s.hasPermission('residences:read'))
  const canCreate = useAuthStore((s) => s.hasPermission('residences:create'))
  const canUpdate = useAuthStore((s) => s.hasPermission('residences:update'))
  const canDelete = useAuthStore((s) => s.hasPermission('residences:delete'))
  const { data: stats } = useDashboardStats()

  const [tab, setTab] = useState<ResidenceType>('permanent')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<string>('')
  const [hamletId, setHamletId] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Residence | null>(null)

  const { data, isPending, isError } = useResidences({ search, hamletId, residenceType: tab, status, page, pageSize })
  const { data: hamlets } = useHamlets({ page: 1, pageSize: 100 })
  const hamletTree = useMemo(() => buildHamletTreeList(hamlets?.data ?? []), [hamlets])
  const remove = useDeleteResidence()

  if (!canRead) return <NoPermission module="Cư trú" />

  const counts: Record<ResidenceType, number | undefined> = {
    permanent: stats?.permanent_residences,
    temporary: stats?.temporary_residences,
    temporary_absence: stats?.temporary_absences,
  }
  const active: ActiveFilter[] = []
  if (status) active.push({ key: 'status', label: statusLabels[status as ResidenceStatus], onRemove: () => setStatus('') })
  if (hamletId)
    active.push({ key: 'hamlet', label: `Đơn vị: ${hamlets?.data.find((h) => h.id === hamletId)?.name ?? ''}`, onRemove: () => setHamletId('') })

  const onDelete = (r: Residence) => {
    if (!window.confirm(`Xoá đăng ký ${residenceTypeLabels[r.residence_type].toLowerCase()} của "${r.resident_name}"?`)) return
    remove.mutate(r.id, {
      onSuccess: () => toast.success('Đã xoá đăng ký cư trú.'),
      onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Xoá thất bại'),
    })
  }
  const rows = data?.data ?? []

  return (
    <div className="space-y-5">
      <PageHeader title="Quản lý cư trú" description="Đăng ký thường trú, tạm trú và khai báo tạm vắng theo Luật Cư trú." />

      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {(Object.keys(residenceTypeLabels) as ResidenceType[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setTab(t)
              setPage(1)
            }}
            className={`inline-flex cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === t ? 'border-primary-600 text-primary-700' : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {residenceTypeLabels[t]}
            {counts[t] !== undefined ? (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">{counts[t]}</span>
            ) : null}
          </button>
        ))}
      </div>
      <p className="text-xs text-slate-500">{tabHints[tab]}</p>

      <ListToolbar
        search={search}
        onSearch={(v) => {
          setSearch(v)
          setPage(1)
        }}
        placeholder="Tìm họ tên, CCCD, địa chỉ..."
        filters={active}
        onReset={() => {
          setSearch('')
          setStatus('')
          setHamletId('')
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
        createLabel={`+ Đăng ký ${residenceTypeLabels[tab].toLowerCase()}`}
        extra={
          <>
            <div className="w-40">
              <Select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value)
                  setPage(1)
                }}
              >
                <option value="">Mọi trạng thái</option>
                {Object.entries(statusLabels).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-56">
              <Select
                value={hamletId}
                onChange={(e) => {
                  setHamletId(e.target.value)
                  setPage(1)
                }}
              >
                <option value="">Mọi đơn vị hành chính</option>
                {hamletTree.map(({ hamlet, depth }) => (
                  <option key={hamlet.id} value={hamlet.id}>
                    {formatHamletOptionLabel(hamlet, depth)}
                  </option>
                ))}
              </Select>
            </div>
          </>
        }
      />

      <div className={tableCardClass}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead className={theadClass}>
              <tr>
                <th className={thClass}>Nhân khẩu</th>
                <th className={thClass}>Nơi cư trú</th>
                <th className={thClass}>Thời hạn</th>
                <th className={thClass}>Trạng thái</th>
                <th className={`${thClass} text-right`}>Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isPending ? (
                <StateRow colSpan={5}>Đang tải dữ liệu...</StateRow>
              ) : isError ? (
                <StateRow colSpan={5} error>
                  Không tải được danh sách cư trú.
                </StateRow>
              ) : rows.length === 0 ? (
                <StateRow colSpan={5}>Không có đăng ký phù hợp.</StateRow>
              ) : (
                rows.map((r) => {
                  const st = residenceBadge(r)
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <Link to={`/residents/${r.resident_id}`} className="font-semibold text-slate-900 hover:text-primary-700 hover:underline">
                          {r.resident_name}
                        </Link>
                        <p className="font-mono text-[13px] text-slate-500">{r.personal_id ?? 'Chưa có CCCD'}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <p>{r.address_detail}</p>
                        <p className="text-[13px] text-slate-500">
                          {r.hamlet_name}
                          {r.household_code ? ` · Hộ ${r.household_code}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {formatDateVN(r.start_date)} → {r.end_date ? formatDateVN(r.end_date) : r.residence_type === 'permanent' ? 'Không thời hạn' : 'Chưa xác định'}
                      </td>
                      <td className="px-4 py-3">
                        <Badge color={st.color} dot>
                          {st.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canUpdate ? (
                            <ActionIconButton
                              icon="edit"
                              label="Sửa đăng ký"
                              onClick={() => {
                                setEditing(r)
                                setFormOpen(true)
                              }}
                            />
                          ) : null}
                          {canDelete ? <ActionIconButton icon="delete" label="Xoá đăng ký" onClick={() => onDelete(r)} /> : null}
                        </div>
                      </td>
                    </tr>
                  )
                })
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

      <Modal
        open={formOpen}
        title={editing ? `Cập nhật ${residenceTypeLabels[editing.residence_type].toLowerCase()}` : `Đăng ký ${residenceTypeLabels[tab].toLowerCase()}`}
        onClose={() => setFormOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        {formOpen ? (
          <ResidenceForm key={editing?.id ?? tab} editing={editing} type={editing?.residence_type ?? tab} onClose={() => setFormOpen(false)} />
        ) : null}
      </Modal>
    </div>
  )
}

function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

function ResidenceForm({ editing, type, onClose }: { editing: Residence | null; type: ResidenceType; onClose: () => void }) {
  const { data: hamlets } = useHamlets({ page: 1, pageSize: 100 })
  const save = useSaveResidence()
  const [residentId, setResidentId] = useState(editing?.resident_id ?? '')
  const [hamletId, setHamletId] = useState(editing?.hamlet_id ?? '')
  const [householdId, setHouseholdId] = useState(editing?.household_id ?? '')
  const [address, setAddress] = useState(editing?.address_detail ?? '')
  const [startDate, setStartDate] = useState(editing?.start_date ?? todayISO())
  const [endDate, setEndDate] = useState(editing?.end_date ?? '')
  const [status, setStatus] = useState<ResidenceStatus>(editing?.status ?? 'active')
  const [reason, setReason] = useState(editing?.reason ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const { data: households } = useHouseholds({ hamletId, status: 'active', page: 1, pageSize: 100 }, Boolean(hamletId))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found: Record<string, string> = {}
    if (!editing && !residentId) found.resident = 'Vui lòng chọn nhân khẩu'
    if (!hamletId) found.hamlet = 'Vui lòng chọn đơn vị hành chính'
    if (address.trim().length < 2) found.address = 'Vui lòng nhập địa chỉ cư trú'
    if (!startDate) found.start = 'Vui lòng chọn ngày bắt đầu'
    if (type === 'temporary') {
      if (!endDate) found.end = 'Tạm trú phải có ngày hết hạn'
      else if (endDate < addDays(startDate, 30) || endDate > addDays(startDate, 730)) found.end = 'Thời hạn tạm trú từ 30 ngày đến 2 năm'
    } else if (type === 'temporary_absence' && endDate && endDate < startDate) {
      found.end = 'Ngày trở về phải sau ngày bắt đầu'
    }
    setErrors(found)
    if (Object.keys(found).length > 0) return

    save.mutate(
      {
        id: editing?.id,
        body: {
          resident_id: editing ? undefined : residentId,
          household_id: nullable(householdId),
          hamlet_id: hamletId,
          residence_type: type,
          address_detail: address.trim(),
          start_date: startDate,
          end_date: type === 'permanent' ? null : nullable(endDate),
          status,
          reason: nullable(reason),
        },
      },
      {
        onSuccess: () => {
          toast.success(editing ? 'Đã cập nhật đăng ký cư trú.' : 'Đã đăng ký cư trú.')
          onClose()
        },
        onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Lưu đăng ký cư trú thất bại'),
      },
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Section title={residenceTypeLabels[type]}>
        {editing ? (
          <p className="text-sm">
            Nhân khẩu: <strong>{editing.resident_name}</strong>
          </p>
        ) : (
          <ResidentPicker label="Nhân khẩu" required status="active" value={residentId} error={errors.resident} onChange={(id) => setResidentId(id)} />
        )}
        <div className="space-y-1.5">
          <p className="text-[13px] font-semibold text-slate-700">
            Đơn vị hành chính <span className="text-red-500">*</span>
          </p>
          <CascadingAreaSelect
            hamlets={hamlets?.data ?? []}
            value={hamletId}
            onChange={(v) => {
              setHamletId(v)
              setHouseholdId('')
            }}
            required
            error={errors.hamlet}
          />
        </div>
        <Input label={type === 'temporary_absence' ? 'Nơi đến tạm vắng *' : 'Địa chỉ cư trú *'} value={address} error={errors.address} onChange={(e) => setAddress(e.target.value)} />
        <Select label="Thuộc hộ gia đình" value={householdId} onChange={(e) => setHouseholdId(e.target.value)} disabled={!hamletId}>
          <option value="">-- Không gắn hộ --</option>
          {(households?.data ?? []).map((h) => (
            <option key={h.id} value={h.id}>
              {h.household_code} — {h.head_resident_name ?? 'chưa có chủ hộ'}
            </option>
          ))}
        </Select>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <DatePicker label="Ngày bắt đầu *" value={startDate} onChange={setStartDate} error={errors.start} />
          {type !== 'permanent' ? (
            <DatePicker
              label={type === 'temporary' ? 'Ngày hết hạn *' : 'Ngày dự kiến trở về'}
              value={endDate}
              onChange={setEndDate}
              error={errors.end}
            />
          ) : null}
          {editing ? (
            <Select label="Trạng thái" value={status} onChange={(e) => setStatus(e.target.value as ResidenceStatus)}>
              {Object.entries(statusLabels)
                .filter(([v]) => !(type === 'permanent' && v === 'expired'))
                .map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
            </Select>
          ) : null}
        </div>
        <Textarea label={type === 'temporary_absence' ? 'Lý do tạm vắng' : 'Ghi chú / lý do'} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Section>
      <FormActions onCancel={onClose} submitLabel={editing ? 'Lưu thay đổi' : 'Đăng ký'} loading={save.isPending} />
    </form>
  )
}
