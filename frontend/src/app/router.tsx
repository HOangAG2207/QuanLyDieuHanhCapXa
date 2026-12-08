import { createBrowserRouter } from 'react-router'
import { LoginPage } from '../features/auth/pages/LoginPage'
import { OrgManagementPage } from '../features/org/pages/OrgManagementPage'
import { HomePage } from '../features/system/pages/HomePage'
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
          { path: 'users', element: <OrgManagementPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])
