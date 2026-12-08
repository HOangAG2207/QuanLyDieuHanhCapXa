import { z } from 'zod'

export const loginSchema = z.object({
  username: z.string().trim().min(2, 'Vui lòng nhập tên đăng nhập (tối thiểu 2 ký tự)'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
  captcha_code: z.string().trim().min(1, 'Vui lòng nhập mã kiểm tra'),
})

export type LoginFormValues = z.infer<typeof loginSchema>

export const updateProfileSchema = z.object({
  full_name: z.string().trim().min(2, 'Họ và tên tối thiểu 2 ký tự').max(200),
  email: z.union([z.literal(''), z.email('Email không hợp lệ')]).optional(),
  phone: z.string().trim().max(20, 'Tối đa 20 ký tự').optional(),
  position: z.string().trim().max(150, 'Tối đa 150 ký tự').optional(),
})

export type UpdateProfileFormValues = z.infer<typeof updateProfileSchema>

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại'),
    new_password: z.string().min(8, 'Mật khẩu mới tối thiểu 8 ký tự').max(200),
    confirm_password: z.string().min(1, 'Vui lòng xác nhận mật khẩu mới'),
  })
  .refine((v) => v.new_password === v.confirm_password, {
    message: 'Mật khẩu xác nhận không khớp',
    path: ['confirm_password'],
  })
  .refine((v) => v.current_password !== v.new_password, {
    message: 'Mật khẩu mới phải khác mật khẩu hiện tại',
    path: ['new_password'],
  })

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>
