---
trigger: model_decision
description: Áp dụng khi viết hoặc sửa code frontend React/Vite/TypeScript/Tailwind v4 trong thư mục frontend/.
---

# Quy ước Frontend (React + Vite + TypeScript + Tailwind CSS v4)

## Thư viện đã chốt
- React Router (routing), TanStack Query (server state), Zustand (client state: auth, UI),
  React Hook Form + Zod (form & validation).
- UI tự viết bằng Tailwind v4 - **KHÔNG dùng shadcn/ui** hay bộ UI kit khác khi chưa hỏi.
- Package manager: **npm** (commit `package-lock.json`).
- React Router v8: import từ `react-router` (không dùng `react-router-dom`).
- Lint: `npm run lint` (oxlint, cấu hình `.oxlintrc.json`).

## Cấu trúc
```
frontend/
├── src/
│   ├── app/                # router, providers (QueryClient), layout chính, route guard
│   ├── features/<module>/  # api.ts (hooks TanStack Query), types.ts, schemas.ts (Zod), pages/, components/
│   ├── components/ui/      # component dùng chung tự viết (Button, Input, Table, Modal, Pagination...)
│   ├── stores/             # Zustand store (authStore...)
│   ├── lib/                # apiClient (fetch wrapper + refresh token), format, utils
│   └── index.css           # @import "tailwindcss"; + @theme
├── vite.config.ts
└── Dockerfile
```

## Tailwind CSS v4 - lưu ý
- Cài qua plugin `@tailwindcss/vite`; không dùng `tailwind.config.js` kiểu v3.
- CSS entry: `@import "tailwindcss";`; tuỳ biến theme bằng `@theme { ... }`.
- Không dùng `@tailwind base/components/utilities` (cú pháp v3).

## Quy tắc
- TypeScript `strict`; không dùng `any` (dùng `unknown` + narrowing).
- Function component + hooks; component PascalCase, file `PascalCase.tsx`.
- Dữ liệu từ server dùng TanStack Query; Zustand chỉ cho state phía client (không nhân bản dữ liệu server).
- Schema Zod là nguồn type cho form (`z.infer`).
- Mọi request đi qua `lib/apiClient`: gắn access token, tự refresh khi 401.
- Text giao diện tiếng Việt; ngày `dd/MM/yyyy`, số theo `vi-VN`.
- Hiển thị lỗi từ server; ẩn/hiện menu, nút theo quyền (backend vẫn kiểm soát chính).
- Ưu tiên dùng tốt trên màn hình máy tính văn phòng, vẫn responsive.
