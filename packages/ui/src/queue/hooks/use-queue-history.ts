'use client'

/**
 * Hooks to fetch job history
 */

import { useQuery } from '@tanstack/react-query'
import { useQueueApi } from '../api/provider'
import { usePageVisibility } from '../../hooks/usePageVisibility'
import type { HistoryAllResponse } from '../api'
import { LIB_QUERY_META } from '../../utils/query-meta'

/**
 * Hook to fetch a specific queue's history
 *
 * @param queueName - Queue name
 * @param limit - Maximum number of jobs
 * @param pollInterval - Refetch interval in ms, paused while the page is hidden (default: none)
 *
 * @example
 * ```tsx
 * const { data: history } = useQueueHistory('gateway_processar-dados', 100)
 * ```
 */
export function useQueueHistory(
  queueName: string | null | undefined,
  limit = 50,
  pollInterval?: number
) {
  const api = useQueueApi()
  const isVisible = usePageVisibility()

  return useQuery({
    meta: LIB_QUERY_META,
    queryKey: ['queue', 'history', queueName, limit],
    queryFn: () => api.getHistory(queueName!, limit),
    enabled: !!queueName,
    staleTime: 10_000,
    refetchOnWindowFocus: true,
    refetchInterval: isVisible && pollInterval ? pollInterval : false,
  })
}

/**
 * Hook to fetch history from all queues with advanced filters
 *
 * Features:
 * - Filters by status (completed, failed, all)
 * - Search by ID, name, data, error
 * - Date filter (startDate, endDate)
 * - Pagination (limit, offset)
 * - 10s cache
 *
 * @param params - URLSearchParams with filters
 *
 * @example
 * ```tsx
 * const params = new URLSearchParams({
 *   statuses: 'completed,failed',
 *   search: 'error',
 *   startDate: '2026-01-01',
 *   limit: '50',
 *   offset: '0'
 * })
 * const { data, isLoading } = useQueueHistoryAll(params)
 * ```
 */
export function useQueueHistoryAll(params: URLSearchParams) {
  const api = useQueueApi()

  return useQuery<HistoryAllResponse>({
    meta: LIB_QUERY_META,
    queryKey: ['queue', 'history-all', params.toString()],
    queryFn: () => api.getHistoryAll(params),
    staleTime: 10_000,
    refetchOnWindowFocus: true,
    retry: 2,
  })
}
