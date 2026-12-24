'use client'

/**
 * JobStatsCards - Queue statistics using telamonjs StatCard (accent variant)
 * Click on any card to see the list of jobs with that status.
 */

import { useState } from 'react'
import { Clock, Activity, CheckCircle, XCircle, Timer } from 'lucide-react'
import { StatCard } from '../../components/cards/stat-card'
import { cn } from '../../utils/cn'
import type { DashboardStats } from '../types'
import JobsListModal from './JobsListModal'
import { useTelamonjsT } from '../../i18n/use-t'

type JobStatus = 'waiting' | 'active' | 'completed' | 'failed' | 'delayed'

interface JobStatsCardsProps {
  stats: DashboardStats
  className?: string
}

export default function JobStatsCards({
  stats,
  className
}: JobStatsCardsProps) {
  const t = useTelamonjsT()
  const [selectedStatus, setSelectedStatus] = useState<JobStatus | null>(null)

  return (
    <>
      {/* By the width of the panel, not of the screen: five in a row, else three (two on a phone) */}
      <div className={cn('[container-type:inline-size]', className)}>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(max(9rem,28%),1fr))] gap-2 [@container_(min-width:47rem)]:grid-cols-5">
          <StatCard
            label={t('queue.stats.waiting')}
            value={stats.totalWaiting}
            icon={Clock}
            color="yellow"
            variant="accent"
            size="compact"
            onClick={() => setSelectedStatus('waiting')}
          />
          <StatCard
            label={t('queue.stats.active')}
            value={stats.totalActive}
            icon={Activity}
            color="blue"
            variant="accent"
            size="compact"
            pulse
            onClick={() => setSelectedStatus('active')}
          />
          <StatCard
            label={t('queue.stats.completed')}
            value={stats.totalCompleted}
            icon={CheckCircle}
            color="green"
            variant="accent"
            size="compact"
            onClick={() => setSelectedStatus('completed')}
          />
          <StatCard
            label={t('queue.stats.failed')}
            value={stats.totalFailed}
            icon={XCircle}
            color="red"
            variant="accent"
            size="compact"
            onClick={() => setSelectedStatus('failed')}
          />
          <StatCard
            label={t('queue.stats.delayed')}
            value={stats.totalDelayed}
            icon={Timer}
            color="purple"
            variant="accent"
            size="compact"
            onClick={() => setSelectedStatus('delayed')}
          />
        </div>
      </div>

      <JobsListModal
        status={selectedStatus}
        onClose={() => setSelectedStatus(null)}
      />
    </>
  )
}
