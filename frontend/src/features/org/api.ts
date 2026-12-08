import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '../../lib/apiClient'
import type {
  CreateUserFormValues,
  DepartmentFormValues,
  ResetPasswordFormValues,
  UpdateUserFormValues,
} from './schemas'
import type { Department, OrgUser, PaginatedResponse, Permission, Role } from './types'

function buildQuery(params: Record<string, string | number | boolean | undefined>) {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') qs.set(k, String(v))
  }
  const s = qs.toString()
  return s ? `?${s}` : ''
}

// ---- Departments ----

export function useDepartments(params: { search?: string; page: number; pageSize: number }) {
  return useQuery({
    queryKey: ['departments', params],
    queryFn: () =>
      apiRequest<PaginatedResponse<Department>>(
        `/departments${buildQuery({
          search: params.search,
          page: params.page,
          page_size: params.pageSize,
        })}`,
      ),
  })
}

export function useCreateDepartment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: DepartmentFormValues) =>
      apiRequest<{ data: Department }>('/departments', {
        method: 'POST',
        body: JSON.stringify({
          code: values.code,
          name: values.name,
          description: values.description || null,
          is_active: values.is_active,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['departments'] })
    },
  })
}

export function useUpdateDepartment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: DepartmentFormValues }) =>
      apiRequest<{ data: Department }>(`/departments/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          code: values.code,
          name: values.name,
          description: values.description || null,
          is_active: values.is_active,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['departments'] })
      void qc.invalidateQueries({ queryKey: ['users'] })
    },
  })
}

export function useDeleteDepartment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/departments/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['departments'] })
    },
  })
}

// ---- Users ----

export function useUsers(params: {
  search?: string
  departmentId?: string
  page: number
  pageSize: number
}) {
  return useQuery({
    queryKey: ['users', params],
    queryFn: () =>
      apiRequest<PaginatedResponse<OrgUser>>(
        `/users${buildQuery({
          search: params.search,
          department_id: params.departmentId,
          page: params.page,
          page_size: params.pageSize,
        })}`,
      ),
  })
}

export function useCreateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: CreateUserFormValues) =>
      apiRequest<{ data: OrgUser }>('/users', {
        method: 'POST',
        body: JSON.stringify({
          username: values.username,
          password: values.password,
          full_name: values.full_name,
          email: values.email || null,
          phone: values.phone || null,
          position: values.position || null,
          department_id: values.department_id || null,
          is_active: values.is_active,
          role_ids: values.role_ids,
          managed_hamlet_ids: values.managed_hamlet_ids,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['users'] })
    },
  })
}

export function useUpdateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: UpdateUserFormValues }) =>
      apiRequest<{ data: OrgUser }>(`/users/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          full_name: values.full_name,
          email: values.email || null,
          phone: values.phone || null,
          position: values.position || null,
          department_id: values.department_id || null,
          is_active: values.is_active,
          role_ids: values.role_ids,
          managed_hamlet_ids: values.managed_hamlet_ids,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['users'] })
    },
  })
}

export function useResetUserPassword() {
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: ResetPasswordFormValues }) =>
      apiRequest(`/users/${id}/password`, {
        method: 'PATCH',
        body: JSON.stringify(values),
      }),
  })
}

export function useDeleteUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/users/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['users'] })
    },
  })
}

// ---- Roles & Permissions ----

export function useRoles(enabled = true) {
  return useQuery({
    queryKey: ['roles'],
    enabled,
    queryFn: async () => (await apiRequest<{ data: Role[] }>('/roles')).data,
    staleTime: 60_000,
  })
}

export function usePermissions(enabled = true) {
  return useQuery({
    queryKey: ['permissions'],
    enabled,
    queryFn: async () => (await apiRequest<{ data: Permission[] }>('/permissions')).data,
    staleTime: 5 * 60_000,
  })
}

export function useCreateRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: {
      code: string
      name: string
      description?: string
      permission_ids: string[]
    }) =>
      apiRequest<{ data: Role }>('/roles', {
        method: 'POST',
        body: JSON.stringify({
          code: values.code,
          name: values.name,
          description: values.description || null,
          permission_ids: values.permission_ids,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['roles'] })
    },
  })
}

export function useUpdateRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      values,
    }: {
      id: string
      values: { name: string; description?: string; permission_ids: string[] }
    }) =>
      apiRequest<{ data: Role }>(`/roles/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: values.name,
          description: values.description || null,
          permission_ids: values.permission_ids,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['roles'] })
      void qc.invalidateQueries({ queryKey: ['users'] })
    },
  })
}

export function useDeleteRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/roles/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['roles'] })
      void qc.invalidateQueries({ queryKey: ['users'] })
    },
  })
}
