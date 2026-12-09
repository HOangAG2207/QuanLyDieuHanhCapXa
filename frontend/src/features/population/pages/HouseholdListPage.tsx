import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
import { Badge } from '../../../components/ui/Badge'
import { Pagination } from '../../../components/ui/Pagination'
import { Select } from '../../../components/ui/Select'
import { ApiError } from '../../../lib/apiClient'
import { useAuthStore } from '../../../stores/authStore'
import { toast } from '../../../stores/toastStore'
import { useHamlets } from '../../residents/api'
import { buildHamletTreeList, formatHamletOptionLabel } from '../../residents/areaLevels'
import { useDeleteHousehold, useHouseholds } from '../api'
import { entries, householdStatusLabels, povertyColors, povertyLabels } from '../labels'
import type { Household } from '../types'
import { HouseholdDetailModal, HouseholdFormModal } from '../components/HouseholdModals'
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

export function HouseholdListPage() {
  const canRead = useAuthStore((s) => s.hasPermission('households:read'))
  const canCreate = useAuthStore((s) => s.hasPermission('households:create'))
  const canUpdate = useAuthStore((s) => s.hasPermission('households:update'))
  const canDelete = useAuthStore((s) => s.hasPermission('households:delete'))
  const [params, setParams] = useSearchParams()
  const openId = params.get('open')

  const [search, setSearch] = useState('')
  const [hamletId, setHamletId] = useState('')
  const [status, setStatus] = useState('active')
  const [poverty, setPoverty] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Household | null>(null)

  const { data, isPending, isError } = useHouseholds({ search, hamletId, status, povertyStatus: poverty, page, pageSize })
  const { data: hamlets } = useHamlets({ page: 1, pageSize: 100 })
  const hamletTree = useMemo(() => buildHamletTreeList(hamlets?.data ?? []), [hamlets])
  const remove = useDeleteHousehold()

  if (!canRead) return <NoPermission module="Hộ gia đình" />

  const reset = (fn: () => void) => () => {
    fn()
    setPage(1)
  }
  const active: ActiveFilter[] = []
  if (status) active.push({ key: 'status', label: householdStatusLabels[status as Household['status']], onRemove: reset(() => setStatus('')) })
  if (poverty) active.push({ key: 'poverty', label: povertyLabels[poverty as Household['poverty_status']], onRemove: reset(() => setPoverty('')) })
  if (hamletId)
    active.push({ key: 'hamlet', label: `Đơn vị: ${hamlets?.data.find((h) => h.id === hamletId)?.name ?? ''}`, onRemove: reset(() => setHamletId('')) })

  const onDelete = (h: Household) => {
    if (!window.confirm(`Xoá hộ ${h.household_code}?`)) return
    remove.mutate(h.id, {
      onSuccess: () => toast.success(`Đã xoá hộ ${h.household_code}.`),
      onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Xoá thất bại'),
    })
  }
  const rows = data?.data ?? []

  return (
    <div className="space-y-5">
      <PageHeader
        title="Quản lý hộ gia đình"
        description="Hộ gia đình, chủ hộ, thành viên và quan hệ với chủ hộ; theo dõi hộ nghèo, cận nghèo."
      />

      <ListToolbar
        search={search}
        onSearch={(v) => {
          setSearch(v)
          setPage(1)
        }}
        placeholder="Tìm mã hộ, địa chỉ, tên chủ hộ..."
        filters={active}
        onReset={reset(() => {
          setSearch('')
          setHamletId('')
          setStatus('')
          setPoverty('')
        })}
        onCreate={
          canCreate
            ? () => {
                setEditing(null)
                setFormOpen(true)
              }
            : undefined
        }
        extra={
          <>
            <div className="w-44">
              <Select
                value={poverty}
                onChange={(e) => {
                  setPoverty(e.target.value)
                  setPage(1)
                }}
              >
                <option value="">Mọi diện hộ</option>
                {entries(povertyLabels)
                  .filter(([v]) => v !== 'none')
                  .map(([v, l]) => (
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
                <option value="">Mọi đơn vị địa bàn</option>
                {hamletTree.map(({ hamlet, depth }) => (
                  <option key={hamlet.id} value={hamlet.id}>
                    {formatHamletOptionLabel(hamlet, depth)}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-40">
              <Select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value)
                  setPage(1)
                }}
              >
                <option value="">Mọi trạng thái</option>
                {entries(householdStatusLabels).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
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
                <th className={thClass}>Mã hộ</th>
                <th className={thClass}>Chủ hộ</th>
                <th className={thClass}>Địa chỉ</th>
                <th className={`${thClass} text-center`}>Thành viên</th>
                <th className={thClass}>Diện hộ</th>
                <th className={`${thClass} text-right`}>Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isPending ? (
                <StateRow colSpan={6}>Đang tải dữ liệu...</StateRow>
              ) : isError ? (
                <StateRow colSpan={6} error>
                  Không tải được danh sách hộ gia đình.
                </StateRow>
              ) : rows.length === 0 ? (
                <StateRow colSpan={6}>Không có hộ gia đình phù hợp.</StateRow>
              ) : (
                rows.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        className="cursor-pointer font-mono font-semibold text-slate-900 hover:text-primary-700 hover:underline"
                        onClick={() => setParams({ open: h.id })}
                      >
                        {h.household_code}
                      </button>
                      {h.status === 'dissolved' ? (
                        <div>
                          <Badge color="slate" dot>
                            Đã giải thể
                          </Badge>
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-slate-800">{h.head_resident_name ?? <span className="text-slate-400">Chưa có</span>}</td>
                    <td className="px-4 py-3 text-slate-700">
                      <p>{h.address_detail}</p>
                      <p className="text-[13px] text-slate-500">{h.hamlet_name}</p>
                    </td>
                    <td className="px-4 py-3 text-center font-semibold text-slate-800">{h.member_count}</td>
                    <td className="px-4 py-3">
                      {h.poverty_status === 'none' ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <Badge color={povertyColors[h.poverty_status]}>
                          {povertyLabels[h.poverty_status]} {h.poverty_year ?? ''}
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <ActionIconButton icon="members" label="Xem thành viên" onClick={() => setParams({ open: h.id })} />
                        {canUpdate ? (
                          <ActionIconButton
                            icon="edit"
                            label="Sửa hộ"
                            onClick={() => {
                              setEditing(h)
                              setFormOpen(true)
                            }}
                          />
                        ) : null}
                        {canDelete ? <ActionIconButton icon="delete" label="Xoá hộ" onClick={() => onDelete(h)} /> : null}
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

      <HouseholdFormModal open={formOpen} editing={editing} onClose={() => setFormOpen(false)} />
      <HouseholdDetailModal householdId={openId} onClose={() => setParams({})} />
    </div>
  )
}
