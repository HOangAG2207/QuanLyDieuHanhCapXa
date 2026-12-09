import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { Select } from '../../../components/ui/Select'
import { ApiError } from '../../../lib/apiClient'
import { selectIsSuperAdmin, useAuthStore } from '../../../stores/authStore'
import { toast } from '../../../stores/toastStore'
import { NoPermission, PageHeader } from '../../population/components/common'
import {
  useCreateEthnicity,
  useCreateReligion,
  useDeleteEthnicity,
  useDeleteReligion,
  useEthnicities,
  useReligions,
  useUpdateEthnicity,
  useUpdateReligion,
} from '../api'
import { catalogItemSchema, type CatalogItemFormValues } from '../schemas'
import type { CatalogItem } from '../types'

type CatalogKind = 'ethnicities' | 'religions'

const META: Record<CatalogKind, { title: string; singular: string; codePlaceholder: string; namePlaceholder: string }> = {
  ethnicities: {
    title: 'Dân tộc',
    singular: 'dân tộc',
    codePlaceholder: 'VD: kinh, khmer, hoa...',
    namePlaceholder: 'VD: Kinh, Khmer, Hoa...',
  },
  religions: {
    title: 'Tôn giáo',
    singular: 'tôn giáo',
    codePlaceholder: 'VD: phat_giao, cong_giao...',
    namePlaceholder: 'VD: Phật giáo, Công giáo...',
  },
}

function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
}

const searchIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4">
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </svg>
)

/** Dân tộc và Tôn giáo: two short reference lists, one tab each, shown as a grid of cards. */
export function EthnicReligionPage() {
  const canEth = useAuthStore((s) => s.hasPermission('ethnicities:read'))
  const canRel = useAuthStore((s) => s.hasPermission('religions:read'))
  const isAdmin = useAuthStore(selectIsSuperAdmin)
  const [params, setParams] = useSearchParams()

  const tabs = (['ethnicities', 'religions'] as const).filter((k) => (k === 'ethnicities' ? canEth : canRel))
  const requested = params.get('tab')
  const kind: CatalogKind = tabs.find((t) => t === requested) ?? tabs[0] ?? 'ethnicities'

  const ethQuery = useEthnicities(isAdmin)
  const relQuery = useReligions(isAdmin)
  const counts: Record<CatalogKind, number | undefined> = {
    ethnicities: ethQuery.data?.length,
    religions: relQuery.data?.length,
  }

  if (tabs.length === 0) return <NoPermission module="Dân tộc – Tôn giáo" />

  return (
    <div className="space-y-4">
      <PageHeader title="Dân tộc – Tôn giáo" description="Danh mục dân tộc và tôn giáo dùng chung cho hồ sơ nhân khẩu." />
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex gap-1 border-b border-slate-200 px-3 pt-2">
          {tabs.map((t) => {
            const active = t === kind
            return (
              <button
                key={t}
                type="button"
                onClick={() => setParams({ tab: t }, { replace: true })}
                className={`-mb-px cursor-pointer border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
                  active ? 'border-primary-600 text-primary-700' : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {META[t].title}
                {counts[t] !== undefined ? (
                  <span
                    className={`ml-2 rounded-full px-2 py-0.5 text-xs ${active ? 'bg-primary-50 text-primary-700' : 'bg-slate-100 text-slate-500'}`}
                  >
                    {counts[t]}
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>
        <CatalogPanel key={kind} kind={kind} query={kind === 'ethnicities' ? ethQuery : relQuery} />
      </section>
    </div>
  )
}

function CatalogPanel({
  kind,
  query,
}: {
  kind: CatalogKind
  query: { data?: CatalogItem[]; isPending: boolean; isError: boolean }
}) {
  const meta = META[kind]
  const canCreate = useAuthStore((s) => s.hasPermission(`${kind}:create`))
  const canUpdate = useAuthStore((s) => s.hasPermission(`${kind}:update`))
  const canDelete = useAuthStore((s) => s.hasPermission(`${kind}:delete`))
  const isAdmin = useAuthStore(selectIsSuperAdmin)

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<CatalogItem | null>(null)

  const deleteEth = useDeleteEthnicity()
  const deleteRel = useDeleteReligion()
  const remove = kind === 'ethnicities' ? deleteEth : deleteRel

  const items = useMemo(() => {
    const q = fold(search)
    return (query.data ?? [])
      .filter((it) => (status === '' ? true : String(it.is_active) === status))
      .filter((it) => !q || fold(it.name).includes(q) || it.code.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  }, [query.data, search, status])

  const onDelete = (item: CatalogItem) => {
    if (!window.confirm(`Xoá ${meta.singular} "${item.name}"?`)) return
    remove.mutate(item.id, {
      onSuccess: () => toast.success(`Đã xoá ${meta.singular} "${item.name}".`),
      onError: (err) =>
        toast.error(err instanceof ApiError ? err.message : `Không thể xoá ${meta.singular} đang được sử dụng.`),
    })
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 p-4 pb-0">
        <div className="flex min-w-0 flex-1 flex-wrap gap-2">
          <div className="w-full sm:w-72">
            <Input
              placeholder={`Tìm ${meta.singular}...`}
              value={search}
              leftIcon={searchIcon}
              onChange={(e) => setSearch(e.target.value)}
              onClear={() => setSearch('')}
            />
          </div>
          {isAdmin ? (
            <div className="w-44">
              <Select aria-label="Lọc theo trạng thái" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">Mọi trạng thái</option>
                <option value="true">Đang dùng</option>
                <option value="false">Ngừng dùng</option>
              </Select>
            </div>
          ) : null}
        </div>
        {canCreate ? (
          <Button
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
          >
            + Thêm {meta.singular}
          </Button>
        ) : null}
      </div>

      <div className="p-4">
        {query.isPending ? (
          <p className="py-8 text-center text-sm text-slate-500">Đang tải dữ liệu...</p>
        ) : query.isError ? (
          <p className="py-8 text-center text-sm text-red-600">Không tải được danh mục {meta.singular}.</p>
        ) : items.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">Không có {meta.singular} phù hợp.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {items.map((it) => (
              <li
                key={it.id}
                className={`group relative rounded-lg border px-3.5 py-3 transition-colors ${
                  it.is_active ? 'border-slate-200 bg-white hover:border-primary-300 hover:bg-primary-50/30' : 'border-dashed border-slate-300 bg-slate-50'
                }`}
              >
                <p className={`truncate pr-14 font-semibold ${it.is_active ? 'text-slate-900' : 'text-slate-400'}`} title={it.name}>
                  {it.name}
                </p>
                <p className="mt-0.5 flex items-center gap-2">
                  <code className="font-mono text-xs text-slate-500">{it.code}</code>
                  {isAdmin && !it.is_active ? (
                    <Badge color="slate" className="!px-1.5 !py-0 !text-[11px]">
                      Ngừng dùng
                    </Badge>
                  ) : null}
                </p>
                {canUpdate || canDelete ? (
                  <span className="absolute top-2 right-2 flex items-center gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                    {canUpdate ? (
                      <ActionIconButton
                        icon="edit"
                        label={`Sửa ${meta.singular}`}
                        onClick={() => {
                          setEditing(it)
                          setFormOpen(true)
                        }}
                      />
                    ) : null}
                    {canDelete ? <ActionIconButton icon="delete" label={`Xoá ${meta.singular}`} onClick={() => onDelete(it)} /> : null}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      <Modal
        open={formOpen}
        title={editing ? `Cập nhật ${meta.singular}` : `Thêm ${meta.singular}`}
        onClose={() => setFormOpen(false)}
      >
        {formOpen ? (
          <CatalogItemForm key={editing?.id ?? 'new'} kind={kind} editing={editing} onClose={() => setFormOpen(false)} />
        ) : null}
      </Modal>
    </div>
  )
}

function CatalogItemForm({ kind, editing, onClose }: { kind: CatalogKind; editing: CatalogItem | null; onClose: () => void }) {
  const meta = META[kind]
  const isAdmin = useAuthStore(selectIsSuperAdmin)
  const createEth = useCreateEthnicity()
  const updateEth = useUpdateEthnicity()
  const createRel = useCreateReligion()
  const updateRel = useUpdateReligion()
  const create = kind === 'ethnicities' ? createEth : createRel
  const update = kind === 'ethnicities' ? updateEth : updateRel

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CatalogItemFormValues>({
    resolver: zodResolver(catalogItemSchema),
    defaultValues: editing
      ? { code: editing.code, name: editing.name, is_active: editing.is_active }
      : { code: '', name: '', is_active: true },
  })

  const onSubmit = (values: CatalogItemFormValues) => {
    const done = {
      onSuccess: () => {
        toast.success(`Đã ${editing ? 'cập nhật' : 'thêm'} ${meta.singular} "${values.name}".`)
        onClose()
      },
      onError: (err: unknown) => toast.error(err instanceof ApiError ? err.message : 'Lưu thất bại'),
    }
    if (editing) update.mutate({ id: editing.id, values }, done)
    else create.mutate(values, done)
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <Input label={`Tên ${meta.singular} *`} placeholder={meta.namePlaceholder} error={errors.name?.message} {...register('name')} />
      <Input label="Mã *" placeholder={meta.codePlaceholder} error={errors.code?.message} {...register('code')} />
      {isAdmin ? (
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            className="size-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
            {...register('is_active')}
          />
          Đang sử dụng
        </label>
      ) : null}
      <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
        <Button type="button" variant="secondary" onClick={onClose}>
          Huỷ
        </Button>
        <Button type="submit" loading={create.isPending || update.isPending}>
          {editing ? 'Lưu thay đổi' : 'Thêm mới'}
        </Button>
      </div>
    </form>
  )
}
