import { DatePicker } from '../../../components/ui/DatePicker'
import { Input } from '../../../components/ui/Input'
import { Select } from '../../../components/ui/Select'
import { genderLabels } from '../../population/labels'
import { ChoiceCards } from '../../population/components/common'
import { ResidentPicker } from '../../population/components/ResidentPicker'
import type { Gender } from '../../population/types'
import type { CatalogItem } from '../../residents/types'
import type { PartySlot } from '../labels'
import type { PartyDraft } from './partyDraft'

export function PartyFields({
  slot,
  label,
  draft,
  onChange,
  ethnicities,
  error,
  excludeIds,
  linkLocked = false,
}: {
  slot: PartySlot
  /** Label adjusted to the details (overrides slot.label). */
  label?: string
  draft: PartyDraft
  onChange: (d: PartyDraft) => void
  ethnicities: CatalogItem[]
  error?: string
  excludeIds: string[]
  /** The party's link cannot change (e.g. a resident created by this khai sinh). */
  linkLocked?: boolean
}) {
  const title = label ?? slot.label
  const set = (patch: Partial<PartyDraft>) => onChange({ ...draft, ...patch })

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/40 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-800">
          {title} {slot.required ? <span className="text-red-500">*</span> : null}
        </p>
        <div className="flex items-center gap-3">
          {!slot.required ? (
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600">
              <input
                type="checkbox"
                className="size-4 accent-primary-600"
                checked={draft.enabled}
                onChange={(e) => set({ enabled: e.target.checked })}
              />
              Có thông tin
            </label>
          ) : null}
          {draft.enabled && !linkLocked ? (
            <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-xs font-medium">
              {(
                [
                  ['linked', 'Chọn nhân khẩu'],
                  ['manual', 'Nhập thông tin'],
                ] as const
              ).map(([m, text]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => set({ mode: m })}
                  className={`cursor-pointer rounded-md px-2.5 py-1 transition-colors ${
                    draft.mode === m ? 'bg-primary-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {text}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {!draft.enabled ? null : draft.mode === 'linked' ? (
        <ResidentPicker
          label="Nhân khẩu"
          required
          value={draft.resident_id}
          gender={slot.gender}
          status={slot.status}
          excludeIds={excludeIds}
          disabled={linkLocked}
          error={error}
          onChange={(id, resident) => set({ resident_id: id, resident })}
        />
      ) : (
        <>
          {slot.hint ? <p className="text-xs text-slate-500">{slot.hint}</p> : null}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Họ và tên *"
              value={draft.full_name}
              error={error}
              onChange={(e) => set({ full_name: e.target.value })}
            />
            <DatePicker label="Ngày sinh" value={draft.date_of_birth} onChange={(v) => set({ date_of_birth: v })} />
            {slot.gender ? (
              <Input label="Giới tính" value={genderLabels[slot.gender]} disabled />
            ) : (
              <ChoiceCards
                label="Giới tính"
                value={draft.gender as Gender}
                options={[
                  ['male', genderLabels.male],
                  ['female', genderLabels.female],
                ]}
                onChange={(g) => set({ gender: g })}
              />
            )}
            <Input
              label="Số định danh cá nhân"
              inputMode="numeric"
              maxLength={12}
              value={draft.personal_id}
              onChange={(e) => set({ personal_id: e.target.value.replace(/\D/g, '') })}
            />
            <Select label="Dân tộc" value={draft.ethnicity_id} onChange={(e) => set({ ethnicity_id: e.target.value })}>
              <option value="">-- Chọn dân tộc --</option>
              {ethnicities.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </Select>
            <Input label="Quốc tịch" value={draft.nationality} onChange={(e) => set({ nationality: e.target.value })} />
          </div>
          <Input label="Nơi cư trú" value={draft.address} onChange={(e) => set({ address: e.target.value })} />
        </>
      )}

      {draft.enabled && slot.relationship ? (
        <Input
          label="Quan hệ với người được đăng ký"
          placeholder="VD: Cha, Mẹ, Con, Anh ruột..."
          value={draft.relationship}
          onChange={(e) => set({ relationship: e.target.value })}
        />
      ) : null}
    </div>
  )
}
