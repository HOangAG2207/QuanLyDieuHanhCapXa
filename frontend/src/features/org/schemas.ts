import { z } from 'zod'

export const departmentSchema = z.object({
  code: z.string().trim().min(2, 'Mã phòng ban tối thiểu 2 ký tự').max(50, 'Tối đa 50 ký tự'),
  name: z.string().trim().min(2, 'Tên phòng ban tối thiểu 2 ký tự').max(200, 'Tối đa 200 ký tự'),
  description: z.string().trim().max(1000, 'Tối đa 1000 ký tự').optional(),
  is_active: z.boolean(),
})

export type DepartmentFormValues = z.infer<typeof departmentSchema>

export const createUserSchema = z.object({
  username: z.string().trim().min(2, 'Tên đăng nhập tối thiểu 2 ký tự').max(100),
  password: z.string().min(8, 'Mật khẩu tối thiểu 8 ký tự').max(200),
  full_name: z.string().trim().min(2, 'Họ và tên tối thiểu 2 ký tự').max(200),
  email: z.union([z.literal(''), z.email('Email không hợp lệ')]).optional(),
  phone: z.string().trim().max(20, 'Tối đa 20 ký tự').optional(),
  position: z.string().trim().max(150, 'Tối đa 150 ký tự').optional(),
  department_id: z.string().optional(),
  is_active: z.boolean(),
  role_ids: z.array(z.string()),
  managed_hamlet_ids: z.array(z.string()),
})

export type CreateUserFormValues = z.infer<typeof createUserSchema>

export const updateUserSchema = z.object({
  full_name: z.string().trim().min(2, 'Họ và tên tối thiểu 2 ký tự').max(200),
  email: z.union([z.literal(''), z.email('Email không hợp lệ')]).optional(),
  phone: z.string().trim().max(20, 'Tối đa 20 ký tự').optional(),
  position: z.string().trim().max(150, 'Tối đa 150 ký tự').optional(),
  department_id: z.string().optional(),
  is_active: z.boolean(),
  role_ids: z.array(z.string()),
  managed_hamlet_ids: z.array(z.string()),
})

export type UpdateUserFormValues = z.infer<typeof updateUserSchema>

export const resetPasswordSchema = z.object({
  new_password: z.string().min(8, 'Mật khẩu mới tối thiểu 8 ký tự').max(200),
})

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>

export const createRoleSchema = z.object({
  code: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9][a-z0-9_-]{1,49}$/,
      'Mã vai trò gồm 2–50 ký tự chữ thường, số, gạch dưới (_) hoặc gạch ngang (-)',
    ),
  name: z.string().trim().min(2, 'Tên vai trò tối thiểu 2 ký tự').max(150, 'Tối đa 150 ký tự'),
  description: z.string().trim().max(500, 'Tối đa 500 ký tự').optional(),
})

export type CreateRoleFormValues = z.infer<typeof createRoleSchema>

export const updateRoleSchema = z.object({
  name: z.string().trim().min(2, 'Tên vai trò tối thiểu 2 ký tự').max(150, 'Tối đa 150 ký tự'),
  description: z.string().trim().max(500, 'Tối đa 500 ký tự').optional(),
})

export type UpdateRoleFormValues = z.infer<typeof updateRoleSchema>
