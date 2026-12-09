import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
import { Badge } from '../../../components/ui/Badge'
import { DatePicker } from '../../../components/ui/DatePicker'
import { Modal } from '../../../components/ui/Modal'
import { Pagination } from '../../../components/ui/Pagination'
import { Select } from '../../../components/ui/Select'
import { ApiError } from '../../../lib/apiClient'
import { useAuthStore } from '../../../stores/authStore'
import { toast } from '../../../stores/toastStore'
import {
  ListToolbar,
  NoPermission,
  PageHeader,
  StateRow,
  tableCardClass,
  theadClass,
  thClass,
  type ActiveFilter,
} from '../../population/components/common'
import { formatDateVN } from '../../population/labels'
import { useHamlets } from '../../residents/api'
import { buildHamletTreeList, formatHamletOptionLabel } from '../../residents/areaLevels'
import { useCivilRegistrations, useDeleteCivilRegistration } from '../api'
import { CivilDetail } from '../components/CivilDetail'
import { CivilForm } from '../components/CivilForm'
import {
  civilTypeColors,
  civilTypeLabels,
  civilTypeShortLabels,
  detailSummary,
  mainParty,
  roleLabel,
} from '../labels'
import type { CivilRegistration, CivilType } from '../types'

const CIVIL_TYPES = Object.keys(civilTypeLabels) as CivilType[]

const deleteWarnings: Partial<Record<CivilType, string>> = {
  birth: ' Hồ sơ nhân khẩu do khai sinh tạo ra sẽ bị xoá nếu chưa phát sinh dữ liệu khác; cha, mẹ được gỡ khỏi hồ sơ.',
  death: ' Nhân khẩu được khôi phục trạng thái trước khi khai tử (cư trú và hộ cần đăng ký lại).',
  marriage: ' Tình trạng hôn nhân của hai bên được khôi phục như trước khi đăng ký.',
  parent_child: ' Cha/mẹ được gỡ khỏi hồ sơ người con.',
}

export function CivilRegistrationPage() {
  const canRead = useAuthStore((s) => s.hasPermission('civil_registrations:read'))
  const canCreate = useAuthStore((s) => s.hasPermission('civil_registrations:create'))
  const canUpdate = useAuthStore((s) => s.hasPermission('civil_registrations:update'))
  const canDelete = useAuthStore((s) => s.hasPermission('civil_registrations:delete'))

  const [params, setParams] = useSearchParams()
  const typeParam = params.get('type')
  const tab: CivilType | '' = CIVIL_TYPES.includes(typeParam as CivilType) ? (typeParam as CivilType) : ''
  const openId = params.get('open')

  const [search, setSearch] = useState('')
  const [hamletId, setHamletId] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<CivilRegistration | null>(null)

  const { data, isPending, isError } = useCivilRegistrations(
    { search, registrationType: tab, hamletId, fromDate, toDate, page, pageSize },
    canRead,
  )
  const { data: hamlets } = useHamlets({ page: 1, pageSize: 100 })
  const hamletTree = useMemo(() => buildHamletTreeList(hamlets?.data ?? []), [hamlets])
  const remove = useDeleteCivilRegistration()

  if (!canRead) return <NoPermission module="Tư pháp – Hộ tịch" />

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next)
  }

  const active: ActiveFilter[] = []
  if (hamletId)
    active.push({
      key: 'hamlet',
      label: `Đơn vị: ${hamlets?.data.find((h) => h.id === hamletId)?.name ?? ''}`,
      onRemove: () => setHamletId(''),
    })
  if (fromDate || toDate)
    active.push({
      key: 'date',
      label: `Ngày ĐK: ${fromDate ? formatDateVN(fromDate) : '…'} – ${toDate ? formatDateVN(toDate) : '…'}`,
      onRemove: () => {
        setFromDate('')
        setToDate('')
      },
    })

  const onDelete = (r: CivilRegistration) => {
    const who = mainParty(r)?.full_name ?? ''
    const warning = deleteWarnings[r.registration_type] ?? ''
    if (!window.confirm(`Xoá đăng ký ${civilTypeLabels[r.registration_type].toLowerCase()} số ${r.registration_no} (${who})?${warning}`))
      return
    remove.mutate(r.id, {
      onSuccess: () => {
        toast.success('Đã xoá đăng ký hộ tịch.')
        if (openId === r.id) setParam('open', null)
      },
      onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Xoá thất bại'),
    })
  }

  const openEdit = (r: CivilRegistration) => {
    setEditing(r)
    setFormOpen(true)
  }

  const rows = data?.data ?? []
  const openRow = rows.find((r) => r.id === openId) ?? null

  return (
    <div className="space-y-5">
      <PageHeader
        title="Sổ hộ tịch"
        description="Đăng ký khai sinh, khai tử, kết hôn, xác nhận tình trạng hôn nhân, nhận cha mẹ con, giám hộ và thay đổi, cải chính hộ tịch."
      />

      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {(['', ...CIVIL_TYPES] as const).map((t) => (
          <button
            key={t || 'all'}
            type="button"
            onClick={() => {
              setParam('type', t || null)
              setPage(1)
            }}
            className={`inline-flex cursor-pointer items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors ${
              tab === t ? 'border-primary-600 text-primary-700' : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {t ? civilTypeShortLabels[t] : 'Tất cả'}
            {tab === t && data ? (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">{data.meta.total}</span>
            ) : null}
          </button>
        ))}
      </div>

      <ListToolbar
        search={search}
        onSearch={(v) => {
          setSearch(v)
          setPage(1)
        }}
        placeholder="Tìm số đăng ký, họ tên, số định danh..."
        filters={active}
        onReset={() => {
          setSearch('')
          setHamletId('')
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
        createLabel={tab ? `+ Đăng ký ${civilTypeShortLabels[tab].toLowerCase()}` : '+ Đăng ký hộ tịch'}
        extra={
          <>
            <div className="w-52">
              <Select
                value={hamletId}
                onChange={(e) => {
                  setHamletId(e.target.value)
                  setPage(1)
                }}
              >
                <option value="">Mọi đơn vị</option>
                {hamletTree.map(({ hamlet, depth }) => (
                  <option key={hamlet.id} value={hamlet.id}>
                    {formatHamletOptionLabel(hamlet, depth)}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-40">
              <DatePicker
                value={fromDate}
                onChange={(v) => {
                  setFromDate(v)
                  setPage(1)
                }}
                placeholder="Từ ngày"
              />
            </div>
            <div className="w-40">
              <DatePicker
                value={toDate}
                onChange={(v) => {
                  setToDate(v)
                  setPage(1)
                }}
                placeholder="Đến ngày"
              />
            </div>
          </>
        }
      />

      <div className={tableCardClass}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead className={theadClass}>
              <tr>
                <th className={thClass}>Số ĐK · Ngày</th>
                <th className={thClass}>Loại việc</th>
                <th className={thClass}>Người được đăng ký</th>
                <th className={thClass}>Người liên quan khác</th>
                <th className={thClass}>Đơn vị</th>
                <th className={`${thClass} text-right`}>Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isPending ? (
                <StateRow colSpan={6}>Đang tải dữ liệu...</StateRow>
              ) : isError ? (
                <StateRow colSpan={6} error>
                  Không tải được sổ hộ tịch.
                </StateRow>
              ) : rows.length === 0 ? (
                <StateRow colSpan={6}>Chưa có đăng ký hộ tịch phù hợp.</StateRow>
              ) : (
                rows.map((r) => {
                  const main = mainParty(r)
                  const others = r.parties.filter((p) => p.id !== main?.id)
                  const summary = detailSummary(r)
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="font-mono font-semibold text-slate-900">{r.registration_no}</p>
                        <p className="text-[13px] text-slate-500">
                          {formatDateVN(r.registered_date)}
                          {r.book_no ? ` · Q.${r.book_no}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge color={civilTypeColors[r.registration_type]}>{civilTypeShortLabels[r.registration_type]}</Badge>
                        {summary ? <p className="mt-1 max-w-56 truncate text-[13px] text-slate-500">{summary}</p> : null}
                      </td>
                      <td className="px-4 py-3">
                        {main ? (
                          <>
                            {main.resident_id ? (
                              <Link
                                to={`/residents/${main.resident_id}`}
                                className="font-semibold text-slate-900 hover:text-primary-700 hover:underline"
                              >
                                {main.full_name}
                              </Link>
                            ) : (
                              <span className="font-semibold text-slate-900">{main.full_name}</span>
                            )}
                            {main.personal_id ? <p className="font-mono text-[13px] text-slate-500">{main.personal_id}</p> : null}
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3 text-[13px] text-slate-700">
                        {others.length === 0
                          ? '—'
                          : others.map((p) => (
                              <p key={p.id}>
                                <span className="text-slate-500">{roleLabel(r, p.role)}:</span> {p.full_name}
                              </p>
                            ))}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{r.hamlet_name ?? '—'}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <ActionIconButton icon="view" label="Xem chi tiết" onClick={() => setParam('open', r.id)} />
                          {canUpdate ? <ActionIconButton icon="edit" label="Sửa đăng ký" onClick={() => openEdit(r)} /> : null}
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
        title={editing ? `Cập nhật ${civilTypeLabels[editing.registration_type].toLowerCase()}` : 'Đăng ký hộ tịch'}
        onClose={() => setFormOpen(false)}
        maxWidthClass="max-w-3xl"
      >
        {formOpen ? (
          <CivilForm
            key={editing?.id ?? `new-${tab}`}
            editing={editing}
            initialType={tab || 'birth'}
            onClose={() => setFormOpen(false)}
          />
        ) : null}
      </Modal>

      <Modal open={Boolean(openId)} title="Chi tiết đăng ký hộ tịch" onClose={() => setParam('open', null)} maxWidthClass="max-w-3xl">
        {openId ? (
          <div className="space-y-4">
            <CivilDetail id={openId} />
            {canUpdate && openRow ? (
              <div className="flex justify-end border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setParam('open', null)
                    openEdit(openRow)
                  }}
                  className="cursor-pointer text-sm font-medium text-primary-700 hover:underline"
                >
                  Sửa đăng ký này
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
