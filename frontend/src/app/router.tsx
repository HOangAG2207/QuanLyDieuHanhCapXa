import { createBrowserRouter } from 'react-router'
import { MainLayout } from './layouts/MainLayout'
import { NotFoundPage } from './NotFoundPage'
import { HomePage } from '../features/system/pages/HomePage'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <MainLayout />,
    children: [{ index: true, element: <HomePage /> }],
  },
  { path: '*', element: <NotFoundPage /> },
])
