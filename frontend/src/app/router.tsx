import { createBrowserRouter } from 'react-router'
import { LoginPage } from '../features/auth/pages/LoginPage'
import { ProfilePage } from '../features/auth/pages/ProfilePage'
import { OrgManagementPage } from '../features/org/pages/OrgManagementPage'
import { AreasPage } from '../features/residents/pages/AreasPage'
import { HouseholdsPage } from '../features/residents/pages/HouseholdsPage'
import { ResidencesPage } from '../features/residents/pages/ResidencesPage'
import { ResidentsPage } from '../features/residents/pages/ResidentsPage'
import { SchoolsPage } from '../features/residents/pages/SchoolsPage'
import { SimpleCatalogPage } from '../features/residents/pages/SimpleCatalogPage'
import { VitalEventsPage } from '../features/residents/pages/VitalEventsPage'
import { AuditLogsPage } from '../features/system/pages/AuditLogsPage'
import { GuidePage } from '../features/system/pages/GuidePage'
import { HomePage } from '../features/system/pages/HomePage'
import { SettingsPage } from '../features/system/pages/SettingsPage'
import { MainLayout } from './layouts/MainLayout'
import { NotFoundPage } from './NotFoundPage'
import { ProtectedRoute } from './ProtectedRoute'

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: '/',
        element: <MainLayout />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'residents', element: <ResidentsPage /> },
          { path: 'households', element: <HouseholdsPage /> },
          { path: 'residences', element: <ResidencesPage /> },
          { path: 'vital-events', element: <VitalEventsPage /> },
          { path: 'areas', element: <AreasPage /> },
          { path: 'catalogs/ethnicities', element: <SimpleCatalogPage kind="ethnicities" /> },
          { path: 'catalogs/religions', element: <SimpleCatalogPage kind="religions" /> },
          { path: 'catalogs/schools', element: <SchoolsPage /> },
          { path: 'users', element: <OrgManagementPage /> },
          { path: 'audit-logs', element: <AuditLogsPage /> },
          { path: 'settings', element: <SettingsPage /> },
          { path: 'guide', element: <GuidePage /> },
          { path: 'profile', element: <ProfilePage /> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])
