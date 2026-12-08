import { useState } from 'react'
import { useAuthStore } from '../../../stores/authStore'
import { HamletTab } from '../components/HamletTab'
import { HouseholdTab } from '../components/HouseholdTab'
import { PopulationChangeTab } from '../components/PopulationChangeTab'
import { ResidenceTab } from '../components/ResidenceTab'
import { ResidentTab } from '../components/ResidentTab'

type TabKey = 'residents' | 'households' | 'residences' | 'changes' | 'hamlets'

export function ResidentsPage() {
  const canReadResidents = useAuthStore((s) => s.hasPermission('residents:read'))
  const canReadHouseholds = useAuthStore((s) => s.hasPermission('households:read'))
  const canReadResidences = useAuthStore((s) => s.hasPermission('residences:read'))
  const canReadCatalogs = useAuthStore((s) => s.hasPermission('catalogs:read'))

  const tabs: { key: TabKey; label: string; visible: boolean }[] = [
    { key: 'residents', label: 'Nhân khẩu', visible: canReadResidents },
    { key: 'households', label: 'Hộ gia đình', visible: canReadHouseholds },
    { key: 'residences', label: 'Cư trú', visible: canReadResidences },
    { key: 'changes', label: 'Biến động', visible: canReadResidents },
    { key: 'hamlets', label: 'Thôn / Tổ dân phố', visible: canReadCatalogs },
  ]

  const visibleTabs = tabs.filter((t) => t.visible)
  const [tab, setTab] = useState<TabKey>(visibleTabs[0]?.key ?? 'residents')

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Dân cư – Hộ gia đình – Cư trú</h2>
        <p className="mt-0.5 text-sm text-slate-500">
          Quản lý nhân khẩu, hộ gia đình, đăng ký thường trú/tạm trú/tạm vắng, biến động và danh
          mục thôn/tổ dân phố.
        </p>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {visibleTabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`cursor-pointer border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === t.key
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'residents' && canReadResidents ? <ResidentTab /> : null}
      {tab === 'households' && canReadHouseholds ? <HouseholdTab /> : null}
      {tab === 'residences' && canReadResidences ? <ResidenceTab /> : null}
      {tab === 'changes' && canReadResidents ? <PopulationChangeTab /> : null}
      {tab === 'hamlets' && canReadCatalogs ? <HamletTab /> : null}
    </div>
  )
}
