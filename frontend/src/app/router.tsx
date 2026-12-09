import { createBrowserRouter, Navigate } from 'react-router'
import { LoginPage } from '../features/auth/pages/LoginPage'
import { CivilRegistrationPage } from '../features/civil-status/pages/CivilRegistrationPage'
import { ProfilePage } from '../features/auth/pages/ProfilePage'
import { OrgManagementPage } from '../features/org/pages/OrgManagementPage'
import { AreasPage } from '../features/residents/pages/AreasPage'
import { HouseholdListPage } from '../features/population/pages/HouseholdListPage'
import { PopulationChangePage } from '../features/population/pages/PopulationChangePage'
import { ResidencePage } from '../features/population/pages/ResidencePage'
import { ResidentDetailPage } from '../features/population/pages/ResidentDetailPage'
import { ResidentListPage } from '../features/population/pages/ResidentListPage'
import { RelationshipTypePage } from '../features/population/pages/RelationshipTypePage'
import { WelfareTypePage } from '../features/population/pages/WelfareTypePage'
import { SchoolsPage } from '../features/residents/pages/SchoolsPage'
import { EthnicReligionPage } from '../features/residents/pages/EthnicReligionPage'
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
          { path: 'residents', element: <ResidentListPage /> },
          { path: 'residents/:id', element: <ResidentDetailPage /> },
          { path: 'households', element: <HouseholdListPage /> },
          { path: 'residences', element: <ResidencePage /> },
          { path: 'population-changes', element: <PopulationChangePage /> },
          { path: 'civil-registrations', element: <CivilRegistrationPage /> },
          { path: 'areas', element: <AreasPage /> },
          { path: 'catalogs/ethnicities-religions', element: <EthnicReligionPage /> },
          { path: 'catalogs/ethnicities', element: <Navigate to="/catalogs/ethnicities-religions" replace /> },
          { path: 'catalogs/religions', element: <Navigate to="/catalogs/ethnicities-religions" replace /> },
          { path: 'catalogs/schools', element: <SchoolsPage /> },
          { path: 'catalogs/welfare-types', element: <WelfareTypePage /> },
          { path: 'catalogs/relationship-types', element: <RelationshipTypePage /> },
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
