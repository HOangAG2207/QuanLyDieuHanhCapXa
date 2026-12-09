import { z } from 'zod'

export const hamletSchema = z
  .object({
    parent_id: z.string().optional(),
    level: z.number().int().min(1, 'Cấp đơn vị tối thiểu là 1'),
    unit_type: z.string().trim().min(1, 'Vui lòng chọn loại đơn vị').max(50),
    code: z.string().trim().min(1, 'Vui lòng nhập mã đơn vị địa bàn').max(50),
    name: z.string().trim().min(2, 'Tên đơn vị địa bàn tối thiểu 2 ký tự').max(200),
    sort_order: z.number().int().min(0),
    is_active: z.boolean(),
  })
  .refine((v) => v.level === 1 || Boolean(v.parent_id), {
    message: 'Đơn vị từ Cấp 2 trở xuống bắt buộc chọn đơn vị cấp trên',
    path: ['parent_id'],
  })

export type HamletFormValues = z.infer<typeof hamletSchema>

export const catalogItemSchema = z.object({
  code: z.string().trim().min(1, 'Vui lòng nhập mã danh mục').max(50),
  name: z.string().trim().min(1, 'Vui lòng nhập tên danh mục').max(150),
  is_active: z.boolean(),
})

export type CatalogItemFormValues = z.infer<typeof catalogItemSchema>

export const schoolSchema = z.object({
  hamlet_id: z.string().optional(),
  code: z.string().trim().min(1, 'Vui lòng nhập mã trường').max(50, 'Tối đa 50 ký tự'),
  name: z.string().trim().min(2, 'Tên trường tối thiểu 2 ký tự').max(250, 'Tối đa 250 ký tự'),
  school_level: z.string().trim().min(1, 'Vui lòng chọn cấp học').max(50),
  school_type: z.string().trim().min(1, 'Vui lòng chọn loại hình').max(50),
  address_detail: z.string().trim().max(300, 'Tối đa 300 ký tự').optional(),
  note: z.string().trim().max(1000, 'Tối đa 1000 ký tự').optional(),
})

export type SchoolFormValues = z.infer<typeof schoolSchema>

export const schoolCatalogItemSchema = z.object({
  code: z.string().trim().min(1, 'Vui lòng nhập mã danh mục').max(50, 'Tối đa 50 ký tự'),
  name: z.string().trim().min(1, 'Vui lòng nhập tên danh mục').max(150, 'Tối đa 150 ký tự'),
  sort_order: z.number().int().min(0, 'Thứ tự phải lớn hơn hoặc bằng 0'),
  is_active: z.boolean(),
})

export type SchoolCatalogItemFormValues = z.infer<typeof schoolCatalogItemSchema>

export const residentSchema = z.object({
  hamlet_id: z.string().min(1, 'Vui lòng chọn đơn vị địa bàn quản lý'),
  personal_id: z
    .string()
    .trim()
    .refine((v) => v === '' || /^[0-9]{12}$/.test(v), 'Số định danh / CCCD phải gồm đúng 12 chữ số')
    .optional(),
  full_name: z.string().trim().min(2, 'Họ và tên tối thiểu 2 ký tự').max(200),
  date_of_birth: z.string().min(1, 'Vui lòng chọn ngày sinh'),
  gender: z.enum(['male', 'female']),
  ethnicity_id: z.string().optional(),
  religion_id: z.string().optional(),
  hometown: z.string().trim().max(300).optional(),
  phone: z.string().trim().max(20).optional(),
  occupation: z.string().trim().max(150).optional(),
  father_resident_id: z.string().optional(),
  mother_resident_id: z.string().optional(),
  note: z.string().trim().max(1000).optional(),
})

export type ResidentFormValues = z.infer<typeof residentSchema>

export const householdSchema = z.object({
  household_code: z.string().trim().min(1, 'Vui lòng nhập mã hộ gia đình').max(50),
  hamlet_id: z.string().min(1, 'Vui lòng chọn thôn / tổ dân phố'),
  address_detail: z.string().trim().min(2, 'Vui lòng nhập địa chỉ chi tiết').max(300),
  head_resident_id: z.string().optional(),
  status: z.enum(['active', 'dissolved']),
  note: z.string().trim().max(1000).optional(),
})

export type HouseholdFormValues = z.infer<typeof householdSchema>

export const addMemberSchema = z.object({
  resident_id: z.string().min(1, 'Vui lòng chọn nhân khẩu'),
  relationship_id: z.string().min(1, 'Vui lòng chọn quan hệ với chủ hộ'),
  joined_at: z.string().min(1, 'Vui lòng chọn ngày vào hộ'),
})

export type AddMemberFormValues = z.infer<typeof addMemberSchema>

function parseIsoDateUTC(iso: string): Date | null {
  const parts = iso.split('-').map(Number)
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null
  return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]))
}

export const residenceSchema = z
  .object({
    resident_id: z.string().min(1, 'Vui lòng chọn nhân khẩu'),
    household_id: z.string().optional(),
    hamlet_id: z.string().min(1, 'Vui lòng chọn thôn / tổ dân phố'),
    residence_type: z.enum(['permanent', 'temporary', 'temporary_absence']),
    address_detail: z.string().trim().min(2, 'Vui lòng nhập địa chỉ cư trú').max(300),
    start_date: z.string().min(1, 'Vui lòng chọn ngày bắt đầu'),
    end_date: z.string().optional(),
    status: z.enum(['active', 'expired', 'cancelled']),
    reason: z.string().trim().max(500).optional(),
  })
  .superRefine((v, ctx) => {
    const start = parseIsoDateUTC(v.start_date)
    if (!start) return

    if (v.residence_type === 'temporary') {
      if (!v.end_date) {
        ctx.addIssue({
          code: 'custom',
          message: 'Đăng ký tạm trú bắt buộc có ngày hết hạn',
          path: ['end_date'],
        })
        return
      }
      const end = parseIsoDateUTC(v.end_date)
      if (!end) return

      const minEnd = new Date(start.getTime())
      minEnd.setUTCDate(minEnd.getUTCDate() + 30)
      if (end < minEnd) {
        ctx.addIssue({
          code: 'custom',
          message: 'Thời hạn tạm trú tối thiểu là 30 ngày',
          path: ['end_date'],
        })
        return
      }

      const maxEnd = new Date(start.getTime())
      maxEnd.setUTCFullYear(maxEnd.getUTCFullYear() + 2)
      if (end > maxEnd) {
        ctx.addIssue({
          code: 'custom',
          message: 'Thời hạn tạm trú tối đa là 02 năm',
          path: ['end_date'],
        })
      }
      return
    }

    if (v.residence_type === 'temporary_absence' && v.end_date) {
      const end = parseIsoDateUTC(v.end_date)
      if (end && end < start) {
        ctx.addIssue({
          code: 'custom',
          message: 'Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu',
          path: ['end_date'],
        })
      }
    }
  })

export type ResidenceFormValues = z.infer<typeof residenceSchema>

export const populationChangeSchema = z.object({
  resident_id: z.string().min(1, 'Vui lòng chọn nhân khẩu'),
  household_id: z.string().optional(),
  change_type: z.enum([
    'birth',
    'death',
    'move_in',
    'move_out',
    'split_household',
    'merge_household',
  ]),
  effective_date: z.string().min(1, 'Vui lòng chọn ngày hiệu lực'),
  reference_no: z.string().trim().max(100).optional(),
  note: z.string().trim().max(1000).optional(),
})

export type PopulationChangeFormValues = z.infer<typeof populationChangeSchema>
