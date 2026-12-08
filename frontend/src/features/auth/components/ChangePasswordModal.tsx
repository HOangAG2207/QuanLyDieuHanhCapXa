import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { ApiError } from '../../../lib/apiClient'
import { useChangePassword } from '../api'
import { changePasswordSchema, type ChangePasswordFormValues } from '../schemas'

type ChangePasswordModalProps = {
  open: boolean
  onClose: () => void
}

export function ChangePasswordModal({ open, onClose }: ChangePasswordModalProps) {
  const changePasswordMutation = useChangePassword()
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const form = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      current_password: '',
      new_password: '',
      confirm_password: '',
    },
  })

  const handleClose = () => {
    setMsg(null)
    form.reset({ current_password: '', new_password: '', confirm_password: '' })
    onClose()
  }

  const onSubmit = (values: ChangePasswordFormValues) => {
    setMsg(null)
    changePasswordMutation.mutate(values, {
      onSuccess: () => {
        setMsg({
          type: 'ok',
          text: 'Đổi mật khẩu thành công. Các phiên đăng nhập khác đã được thu hồi.',
        })
        form.reset({ current_password: '', new_password: '', confirm_password: '' })
      },
      onError: (err) => {
        setMsg({
          type: 'err',
          text: err instanceof ApiError ? err.message : 'Đổi mật khẩu thất bại.',
        })
      },
    })
  }

  return (
    <Modal open={open} onClose={handleClose} title="Đổi mật khẩu">
      <p className="mb-4 text-xs text-slate-500">
        Mật khẩu mới cần tối thiểu 8 ký tự và khác mật khẩu hiện tại.
      </p>

      {msg ? (
        <div
          role="alert"
          className={`mb-4 rounded-md border px-3.5 py-2.5 text-sm ${
            msg.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {msg.text}
        </div>
      ) : null}

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          label="Mật khẩu hiện tại *"
          type="password"
          autoComplete="current-password"
          placeholder="Nhập mật khẩu hiện tại"
          error={form.formState.errors.current_password?.message}
          {...form.register('current_password')}
        />
        <Input
          label="Mật khẩu mới *"
          type="password"
          autoComplete="new-password"
          placeholder="Tối thiểu 8 ký tự"
          error={form.formState.errors.new_password?.message}
          {...form.register('new_password')}
        />
        <Input
          label="Xác nhận mật khẩu mới *"
          type="password"
          autoComplete="new-password"
          placeholder="Nhập lại mật khẩu mới"
          error={form.formState.errors.confirm_password?.message}
          {...form.register('confirm_password')}
        />

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
          <Button type="button" variant="secondary" onClick={handleClose}>
            Đóng
          </Button>
          <Button type="submit" loading={changePasswordMutation.isPending}>
            Đổi mật khẩu
          </Button>
        </div>
      </form>
    </Modal>
  )
}
