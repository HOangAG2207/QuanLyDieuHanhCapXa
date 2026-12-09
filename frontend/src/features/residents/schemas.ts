import { z } from 'zod'

export const hamletSchema = z
  .object({
    parent_id: z.string().optional(),
    level: z.number().int().min(1, 'Cấp đơn vị tối thiểu là 1'),
    unit_type: z.string().trim().min(1, 'Vui lòng chọn loại đơn vị').max(50),
    code: z.string().trim().min(1, 'Vui lòng nhập mã đơn vị hành chính').max(50),
    name: z.string().trim().min(2, 'Tên đơn vị hành chính tối thiểu 2 ký tự').max(200),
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
