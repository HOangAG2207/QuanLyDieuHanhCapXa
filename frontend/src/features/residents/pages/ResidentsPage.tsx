import { useState } from 'react'
import { useAuthStore } from '../../../stores/authStore'
import { HamletTab } from '../components/HamletTab'
import { ResidentTab } from '../components/ResidentTab'

type TabKey = 'residents' | 'hamlets'

export function ResidentsPage() {
  const canReadResidents = useAuthStore((s) => s.hasPermission('residents:read'))
  const canReadCatalogs = useAuthStore((s) => s.hasPermission('catalogs:read'))
  const [tab, setTab] = useState<TabKey>(canReadResidents ? 'residents' : 'hamlets')

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Dân cư – Hộ gia đình – Cư trú</h2>
        <p className="mt-0.5 text-sm text-slate-500">
          Quản lý danh sách nhân khẩu và danh mục thôn / ấp / tổ dân phố trên địa bàn xã.
        </p>
      </div>

      <div className="flex gap-1 border-b border-slate-200">
        {canReadResidents ? (
          <button
            type="button"
            onClick={() => setTab('residents')}
            className={`cursor-pointer border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === 'residents'
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Nhân khẩu
          </button>
        ) : null}
        {canReadCatalogs ? (
          <button
            type="button"
            onClick={() => setTab('hamlets')}
            className={`cursor-pointer border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === 'hamlets'
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Thôn / Tổ dân phố
          </button>
        ) : null}
      </div>

      {tab === 'residents' && canReadResidents ? <ResidentTab /> : null}
      {tab === 'hamlets' && canReadCatalogs ? <HamletTab /> : null}
    </div>
  )
}
