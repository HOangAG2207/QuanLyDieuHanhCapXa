import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { ActionIconButton } from "../../../components/ui/ActionIconButton";
import { Badge } from "../../../components/ui/Badge";
import {
  BulkDeleteBar,
  RowCheckbox,
  SelectAllCheckbox,
} from "../../../components/ui/BulkDeleteBar";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { Modal } from "../../../components/ui/Modal";
import { Select } from "../../../components/ui/Select";
import { ApiError } from "../../../lib/apiClient";
import { runBulkDelete, useBulkSelection } from "../../../lib/bulkDelete";
import { selectIsSuperAdmin, useAuthStore } from "../../../stores/authStore";
import { toast } from "../../../stores/toastStore";
import {
  useCreateSchoolLevel,
  useCreateSchoolType,
  useDeleteSchoolLevel,
  useDeleteSchoolType,
  useSchoolLevels,
  useSchoolTypes,
  useUpdateSchoolLevel,
  useUpdateSchoolType,
} from "../api";
import {
  schoolCatalogItemSchema,
  type SchoolCatalogItemFormValues,
} from "../schemas";
import type { CatalogItem } from "../types";

const CONFIG = {
  levels: {
    noun: "cấp học",
    codePlaceholder: "VD: primary, high_school...",
    namePlaceholder: "VD: Tiểu học, THPT...",
    emptyText: "Chưa có cấp học nào.",
  },
  types: {
    noun: "loại hình trường",
    codePlaceholder: "VD: public, private...",
    namePlaceholder: "VD: Công lập, Tư thục...",
    emptyText: "Chưa có loại hình trường nào.",
  },
} as const;

export function SchoolCatalogTab({ kind }: { kind: "levels" | "types" }) {
  const cfg = CONFIG[kind];
  const permPrefix = kind === "levels" ? "school_levels" : "school_types";
  const canCreate = useAuthStore((s) =>
    s.hasPermission(`${permPrefix}:create`),
  );
  const canUpdate = useAuthStore((s) =>
    s.hasPermission(`${permPrefix}:update`),
  );
  const canDelete = useAuthStore((s) =>
    s.hasPermission(`${permPrefix}:delete`),
  );
  const hasRowActions = canUpdate || canDelete;
  const isAdmin = useAuthStore(selectIsSuperAdmin);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CatalogItem | null>(null);

  const levelsQuery = useSchoolLevels(isAdmin, kind === "levels");
  const typesQuery = useSchoolTypes(isAdmin, kind === "types");
  const query = kind === "levels" ? levelsQuery : typesQuery;

  const createLevel = useCreateSchoolLevel();
  const updateLevel = useUpdateSchoolLevel();
  const deleteLevel = useDeleteSchoolLevel();
  const createType = useCreateSchoolType();
  const updateType = useUpdateSchoolType();
  const deleteType = useDeleteSchoolType();

  const createMutation = kind === "levels" ? createLevel : createType;
  const updateMutation = kind === "levels" ? updateLevel : updateType;
  const deleteMutation = kind === "levels" ? deleteLevel : deleteType;

  const filteredItems = useMemo(() => {
    const items = query.data ?? [];
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (
        q &&
        !it.name.toLowerCase().includes(q) &&
        !it.code.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (statusFilter === "active" && !it.is_active) return false;
      if (statusFilter === "inactive" && it.is_active) return false;
      return true;
    });
  }, [query.data, search, statusFilter]);

  const selectableIds = useMemo(
    () => filteredItems.map((it) => it.id),
    [filteredItems],
  );
  const selection = useBulkSelection(selectableIds);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const handleBulkDelete = async () => {
    setBulkDeleting(true);
    try {
      await runBulkDelete(
        selection.selectedIds,
        (id) => deleteMutation.mutateAsync(id),
        cfg.noun,
      );
      selection.clear();
    } finally {
      setBulkDeleting(false);
    }
  };

  const form = useForm<SchoolCatalogItemFormValues>({
    resolver: zodResolver(schoolCatalogItemSchema),
    defaultValues: {
      code: "",
      name: "",
      sort_order: 0,
      is_active: true,
    },
  });

  useEffect(() => {
    if (!modalOpen) return;
    if (editing) {
      form.reset({
        code: editing.code,
        name: editing.name,
        sort_order: editing.sort_order ?? 0,
        is_active: editing.is_active,
      });
    } else {
      form.reset({
        code: "",
        name: "",
        sort_order: (query.data?.length ?? 0) + 1,
        is_active: true,
      });
    }
  }, [modalOpen, editing, form, query.data?.length]);

  const onSubmit = (values: SchoolCatalogItemFormValues) => {
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values },
        {
          onSuccess: () => {
            toast.success(`Đã cập nhật ${cfg.noun} "${values.name}".`);
            setModalOpen(false);
          },
          onError: (err) =>
            toast.error(
              err instanceof ApiError
                ? err.message
                : `Cập nhật ${cfg.noun} thất bại`,
            ),
        },
      );
    } else {
      createMutation.mutate(values, {
        onSuccess: () => {
          toast.success(`Đã thêm ${cfg.noun} "${values.name}".`);
          setModalOpen(false);
        },
        onError: (err) =>
          toast.error(
            err instanceof ApiError ? err.message : `Thêm ${cfg.noun} thất bại`,
          ),
      });
    }
  };

  const handleDelete = (item: CatalogItem) => {
    if (!window.confirm(`Bạn có chắc muốn xoá ${cfg.noun} "${item.name}"?`))
      return;
    deleteMutation.mutate(item.id, {
      onSuccess: () => toast.success(`Đã xoá ${cfg.noun} "${item.name}".`),
      onError: (err) =>
        toast.error(err instanceof ApiError ? err.message : "Xoá thất bại"),
    });
  };

  const hasActiveFilters = Boolean(search || statusFilter);
  const colSpan =
    (canDelete ? 1 : 0) + (hasRowActions ? 4 : 3) + (isAdmin ? 1 : 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <div className="w-full sm:w-60">
            <Input
              placeholder={`Tìm mã, tên ${cfg.noun}...`}
              value={search}
              leftIcon={
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="size-4"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
              }
              onChange={(e) => setSearch(e.target.value)}
              onClear={() => setSearch("")}
            />
          </div>
          {isAdmin ? (
            <div className="w-40">
              <Select
                aria-label="Lọc theo trạng thái"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">Tất cả trạng thái</option>
                <option value="active">Đang dùng</option>
                <option value="inactive">Ngừng dùng</option>
              </Select>
            </div>
          ) : null}
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setStatusFilter("");
              }}
              className="inline-flex h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500 bg-white px-3 text-xs font-semibold text-emerald-700 transition-colors hover:border-emerald-600 hover:bg-emerald-50 hover:text-emerald-800"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-3.5"
                aria-hidden="true"
              >
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
              </svg>
              Đặt lại
            </button>
          ) : null}
        </div>

        {canCreate ? (
          <Button
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="shrink-0 whitespace-nowrap"
          >
            + Thêm mới
          </Button>
        ) : null}
      </div>

      {canDelete ? (
        <BulkDeleteBar
          count={selection.selectedIds.length}
          deleting={bulkDeleting}
          onClear={selection.clear}
          onDelete={() => void handleBulkDelete()}
        />
      ) : null}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead className="border-b border-slate-200 bg-primary-50/40 text-[13px] font-semibold text-primary-700 uppercase">
              <tr>
                {canDelete ? (
                  <th className="w-11 px-4 py-3 text-center">
                    <SelectAllCheckbox
                      checked={selection.allSelected}
                      indeterminate={selection.someSelected}
                      disabled={selectableIds.length === 0}
                      onChange={selection.toggleAll}
                    />
                  </th>
                ) : null}
                <th className="px-4 py-3">Mã</th>
                <th className="px-4 py-3">Tên {cfg.noun}</th>
                <th className="w-28 px-4 py-3 text-center">Thứ tự</th>
                {isAdmin ? <th className="px-4 py-3">Trạng thái</th> : null}
                {hasRowActions ? (
                  <th className="px-4 py-3 text-right">Thao tác</th>
                ) : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {query.isPending ? (
                <tr>
                  <td
                    colSpan={colSpan}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Đang tải dữ liệu...
                  </td>
                </tr>
              ) : query.isError ? (
                <tr>
                  <td
                    colSpan={colSpan}
                    className="px-4 py-8 text-center text-red-600"
                  >
                    Không tải được danh sách {cfg.noun}.
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={colSpan}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    {cfg.emptyText}
                  </td>
                </tr>
              ) : (
                filteredItems.map((it) => (
                  <tr
                    key={it.id}
                    className={
                      selection.selectedSet.has(it.id)
                        ? "bg-primary-50/40"
                        : "hover:bg-slate-50/70"
                    }
                  >
                    {canDelete ? (
                      <td className="px-4 py-3 text-center">
                        <RowCheckbox
                          checked={selection.selectedSet.has(it.id)}
                          label={`Chọn ${cfg.noun} ${it.name}`}
                          onChange={() => selection.toggleOne(it.id)}
                        />
                      </td>
                    ) : null}
                    <td className="px-4 py-3 font-mono text-[13px] font-semibold text-slate-700">
                      {it.code}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {it.name}
                    </td>
                    <td className="px-4 py-3 text-center text-slate-600">
                      {it.sort_order ?? 0}
                    </td>
                    {isAdmin ? (
                      <td className="px-4 py-3">
                        <Badge color={it.is_active ? "emerald" : "slate"} dot>
                          {it.is_active ? "Đang dùng" : "Ngừng dùng"}
                        </Badge>
                      </td>
                    ) : null}
                    {hasRowActions ? (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canUpdate ? (
                            <ActionIconButton
                              icon="edit"
                              label={`Sửa ${cfg.noun}`}
                              onClick={() => {
                                setEditing(it);
                                setModalOpen(true);
                              }}
                            />
                          ) : null}
                          {canDelete ? (
                            <ActionIconButton
                              icon="delete"
                              label={`Xoá ${cfg.noun}`}
                              onClick={() => handleDelete(it)}
                            />
                          ) : null}
                        </div>
                      </td>
                    ) : null}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modalOpen}
        title={editing ? `Cập nhật ${cfg.noun}` : `Thêm ${cfg.noun} mới`}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-lg"
      >
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="space-y-4"
          noValidate
        >
          <div className="space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Mã *"
                placeholder={cfg.codePlaceholder}
                error={form.formState.errors.code?.message}
                {...form.register("code")}
              />
              <Input
                label="Thứ tự hiển thị"
                type="number"
                min={0}
                error={form.formState.errors.sort_order?.message}
                {...form.register("sort_order", { valueAsNumber: true })}
              />
            </div>
            <Input
              label={`Tên ${cfg.noun} *`}
              placeholder={cfg.namePlaceholder}
              error={form.formState.errors.name?.message}
              {...form.register("name")}
            />
            {isAdmin ? (
              <label className="flex cursor-pointer items-center gap-2 pt-1 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  className="size-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                  {...form.register("is_active")}
                />
                Đang sử dụng
              </label>
            ) : null}
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Huỷ
            </Button>
            <Button
              type="submit"
              loading={createMutation.isPending || updateMutation.isPending}
            >
              {editing ? "Lưu thay đổi" : "Thêm mới"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
