import { z } from 'zod'

export const hamletSchema = z.object({
  code: z.string().trim().min(1, 'Vui lòng nhập mã thôn/tổ dân phố').max(50),
  name: z.string().trim().min(2, 'Tên thôn/tổ dân phố tối thiểu 2 ký tự').max(200),
  leader_name: z.string().trim().max(200).optional(),
  leader_phone: z.string().trim().max(20).optional(),
  sort_order: z.number().int().min(0),
  is_active: z.boolean(),
})

export type HamletFormValues = z.infer<typeof hamletSchema>

export const residentSchema = z.object({
  personal_id: z
    .string()
    .trim()
    .refine((v) => v === '' || /^[0-9]{12}$/.test(v), 'Số định danh / CCCD phải gồm đúng 12 chữ số')
    .optional(),
  full_name: z.string().trim().min(2, 'Họ và tên tối thiểu 2 ký tự').max(200),
  date_of_birth: z.string().min(1, 'Vui lòng chọn ngày sinh'),
  gender: z.enum(['male', 'female', 'other']),
  ethnicity_id: z.string().optional(),
  religion_id: z.string().optional(),
  hometown: z.string().trim().max(300).optional(),
  phone: z.string().trim().max(20).optional(),
  occupation: z.string().trim().max(150).optional(),
  status: z.enum(['active', 'deceased', 'moved_out']),
  note: z.string().trim().max(1000).optional(),
})

export type ResidentFormValues = z.infer<typeof residentSchema>
