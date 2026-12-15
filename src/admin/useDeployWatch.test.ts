// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { LoadCatalogResult } from '@/lib/catalogClient';
import { makeCatalog } from '@/test/fixtures';
import { useDeployWatch } from './useDeployWatch';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const published = makeCatalog();
const old = makeCatalog();
old.products[0]!.price = 1;

const result = (catalog = published): LoadCatalogResult => ({ ok: true, catalog });
const opts = { intervalMs: 1000, timeoutMs: 5000 };

describe('useDeployWatch (T57/T58)', () => {
  it('sem publicação pendente fica ocioso e não consulta nada', async () => {
    const fetchCatalog = vi.fn();
    const { result: hook } = renderHook(() => useDeployWatch(null, { ...opts, fetchCatalog }));
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(hook.current).toBe('idle');
    expect(fetchCatalog).not.toHaveBeenCalled();
  });

  it('espera enquanto a vitrine ainda serve a versão antiga e confirma quando muda', async () => {
    const fetchCatalog = vi.fn().mockResolvedValueOnce(result(old)).mockResolvedValueOnce(result(old)).mockResolvedValue(result());
    const { result: hook } = renderHook(() => useDeployWatch(published, { ...opts, fetchCatalog }));

    expect(hook.current).toBe('waiting');
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(hook.current).toBe('waiting');
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(hook.current).toBe('waiting');
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(hook.current).toBe('live');
  });

  it('para de consultar depois de confirmar', async () => {
    const fetchCatalog = vi.fn().mockResolvedValue(result());
    renderHook(() => useDeployWatch(published, { ...opts, fetchCatalog }));
    await act(() => vi.advanceTimersByTimeAsync(1000));
    const calls = fetchCatalog.mock.calls.length;
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(fetchCatalog).toHaveBeenCalledTimes(calls);
  });

  it('desiste depois do tempo limite sem afirmar que atualizou', async () => {
    const fetchCatalog = vi.fn().mockResolvedValue(result(old));
    const { result: hook } = renderHook(() => useDeployWatch(published, { ...opts, fetchCatalog }));
    await act(() => vi.advanceTimersByTimeAsync(7000));
    expect(hook.current).toBe('timeout');
  });

  it('erros de rede ou catálogo inválido contam como "ainda não"', async () => {
    const fetchCatalog = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ ok: false, kind: 'invalid', message: 'x' } as LoadCatalogResult)
      .mockResolvedValue(result());
    const { result: hook } = renderHook(() => useDeployWatch(published, { ...opts, fetchCatalog }));
    await act(() => vi.advanceTimersByTimeAsync(4000));
    expect(hook.current).toBe('live');
  });

  it('cancela a verificação ao desmontar', async () => {
    const fetchCatalog = vi.fn().mockResolvedValue(result(old));
    const { unmount } = renderHook(() => useDeployWatch(published, { ...opts, fetchCatalog }));
    await act(() => vi.advanceTimersByTimeAsync(1000));
    unmount();
    const calls = fetchCatalog.mock.calls.length;
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(fetchCatalog).toHaveBeenCalledTimes(calls);
  });
});
