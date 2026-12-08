import { z } from 'zod'

export const loginSchema = z.object({
  username: z.string().trim().min(2, 'Vui lòng nhập tên đăng nhập (tối thiểu 2 ký tự)'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
})

export type LoginFormValues = z.infer<typeof loginSchema>
