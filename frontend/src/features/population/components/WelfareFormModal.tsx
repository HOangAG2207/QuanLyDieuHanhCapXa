import { useState, type FormEvent } from 'react'
import { DatePicker } from '../../../components/ui/DatePicker'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { Select } from '../../../components/ui/Select'
import { Textarea } from '../../../components/ui/Textarea'
import { ApiError } from '../../../lib/apiClient'
import { toast } from '../../../stores/toastStore'
import { useSaveWelfare, useWelfareTypes } from '../api'
import { nullable } from '../labels'
import type { ResidentWelfare } from '../types'
import { FormActions } from './common'

/** Add or edit a social-welfare entitlement (diện chính sách / bảo trợ) of a resident. */
export function WelfareFormModal({
  residentId,
  editing,
  open,
  onClose,
}: {
  residentId: string
  editing: ResidentWelfare | null
  open: boolean
  onClose: () => void
}) {
  return (
    <Modal open={open} title={editing ? 'Cập nhật diện chính sách' : 'Thêm diện chính sách'} onClose={onClose} maxWidthClass="max-w-xl">
      {open ? <WelfareForm key={editing?.id ?? 'new'} residentId={residentId} editing={editing} onClose={onClose} /> : null}
    </Modal>
  )
}

function WelfareForm({ residentId, editing, onClose }: { residentId: string; editing: ResidentWelfare | null; onClose: () => void }) {
  const { data: types = [] } = useWelfareTypes()
  const save = useSaveWelfare()
  const [typeId, setTypeId] = useState(editing?.welfare_type_id ?? '')
  const [level, setLevel] = useState(editing?.level ?? '')
  const [decisionNo, setDecisionNo] = useState(editing?.decision_no ?? '')
  const [startDate, setStartDate] = useState(editing?.start_date ?? '')
  const [endDate, setEndDate] = useState(editing?.end_date ?? '')
  const [note, setNote] = useState(editing?.note ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const selectedType = types.find((t) => t.id === typeId)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found: Record<string, string> = {}
    if (!typeId) found.type = 'Vui lòng chọn diện chính sách'
    if (selectedType?.has_level && !level.trim()) found.level = `Diện ${selectedType.name} cần ghi mức độ`
    if (!startDate) found.start = 'Vui lòng chọn ngày bắt đầu hưởng'
    if (endDate && startDate && endDate < startDate) found.end = 'Ngày kết thúc phải sau ngày bắt đầu'
    setErrors(found)
    if (Object.keys(found).length > 0) return

    save.mutate(
      {
        residentId,
        welfareId: editing?.id,
        body: {
          welfare_type_id: typeId,
          level: selectedType?.has_level ? nullable(level) : null,
          decision_no: nullable(decisionNo),
          start_date: startDate,
          end_date: nullable(endDate),
          note: nullable(note),
        },
      },
      {
        onSuccess: () => {
          toast.success(editing ? 'Đã cập nhật diện chính sách.' : 'Đã thêm diện chính sách.')
          onClose()
        },
        onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Lưu diện chính sách thất bại'),
      },
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Select label="Diện chính sách / bảo trợ *" value={typeId} error={errors.type} onChange={(e) => setTypeId(e.target.value)}>
            <option value="">-- Chọn diện --</option>
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </div>
        {selectedType?.has_level ? (
          <Input label="Mức độ *" placeholder="VD: Nặng, Đặc biệt nặng" value={level} error={errors.level} onChange={(e) => setLevel(e.target.value)} />
        ) : null}
        <Input label="Số quyết định" value={decisionNo} onChange={(e) => setDecisionNo(e.target.value)} />
        <DatePicker label="Ngày bắt đầu hưởng *" value={startDate} onChange={setStartDate} error={errors.start} />
        <DatePicker label="Ngày kết thúc" value={endDate} onChange={setEndDate} error={errors.end} />
      </div>
      <Textarea label="Ghi chú" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      <FormActions onCancel={onClose} submitLabel={editing ? 'Lưu thay đổi' : 'Thêm diện'} loading={save.isPending} />
    </form>
  )
}
