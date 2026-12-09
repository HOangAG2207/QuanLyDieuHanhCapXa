import { useMemo, useState } from 'react'
import { ApiError } from './apiClient'
import { toast } from '../stores/toastStore'

export function useBulkSelection(selectableIds: string[]) {
  const [rawSelected, setRawSelected] = useState<string[]>([])

  const selectableSet = useMemo(() => new Set(selectableIds), [selectableIds])

  const selectedIds = useMemo(
    () => rawSelected.filter((id) => selectableSet.has(id)),
    [rawSelected, selectableSet],
  )

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])

  const allSelected = selectableIds.length > 0 && selectedIds.length === selectableIds.length
  const someSelected = selectedIds.length > 0 && selectedIds.length < selectableIds.length

  const toggleOne = (id: string) => {
    setRawSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const toggleAll = () => {
    if (allSelected) {
      setRawSelected([])
    } else {
      setRawSelected(selectableIds)
    }
  }

  const clear = () => setRawSelected([])

  return {
    selectedIds,
    selectedSet,
    allSelected,
    someSelected,
    toggleOne,
    toggleAll,
    clear,
  }
}

export async function runBulkDelete(
  ids: string[],
  deleteOne: (id: string) => Promise<unknown>,
  entityLabel: string,
): Promise<void> {
  if (ids.length === 0) return
  if (!window.confirm(`Bạn có chắc chắn muốn xoá ${ids.length} ${entityLabel} đã chọn?`)) {
    return
  }
  const results = await Promise.allSettled(ids.map((id) => deleteOne(id)))
  const succeeded = results.filter((r) => r.status === 'fulfilled').length
  const failed = results.filter((r) => r.status === 'rejected')

  if (succeeded > 0 && failed.length === 0) {
    toast.success(`Đã xoá ${succeeded} ${entityLabel}.`)
  } else if (succeeded > 0 && failed.length > 0) {
    toast.info(
      `Đã xoá ${succeeded} ${entityLabel}, còn ${failed.length} mục không thể xoá (có thể đang được sử dụng).`,
    )
  } else {
    const firstErr = failed[0]?.reason
    toast.error(
      firstErr instanceof ApiError
        ? firstErr.message
        : `Không thể xoá ${entityLabel} đã chọn.`,
    )
  }
}
