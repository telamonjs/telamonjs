/**
 * The stop-impersonation notice goes through sonner, like every other library
 * toast: apps mount `Sonner`, so a shadcn `use-toast` call would never show.
 */
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useStopImpersonation } from './use-stop-impersonation'

const { success, error } = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('sonner', () => ({ toast: { success, error } }))

describe('useStopImpersonation', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows a sonner success toast when stopping succeeds', async () => {
    const { result } = renderHook(() => useStopImpersonation(vi.fn().mockResolvedValue(undefined)))
    await act(() => result.current.stop())
    expect(success).toHaveBeenCalledWith('Sucesso', { description: 'Você voltou ao seu usuário original' })
    expect(error).not.toHaveBeenCalled()
  })

  it('shows a sonner error toast when stopping fails', async () => {
    const { result } = renderHook(() => useStopImpersonation(vi.fn().mockRejectedValue(new Error('x'))))
    await act(() => result.current.stop())
    expect(error).toHaveBeenCalledWith('Erro', {
      description: 'Erro ao parar impersonificação. Tente novamente.',
    })
    expect(result.current.isPending).toBe(false)
  })
})
