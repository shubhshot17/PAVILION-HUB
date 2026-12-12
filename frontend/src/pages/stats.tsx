import { Download, Printer } from 'lucide-react'
import { ErrorState, LoadingBlock, PageHeader } from '@/components/common'
import { Leaderboards } from '@/components/leaderboards'
import { StatsChat } from '@/components/stats-chat'
import { Button } from '@/components/ui/button'
import { useApi } from '@/hooks/use-api'
import { api } from '@/lib/api'
import { downloadCsv, leaderboardExportRows } from '@/lib/exports'

export function StatsPage() {
  const { data, error, loading, reload } = useApi(api.leaders, 'leaders', { poll: 30000 })
  return (
    <>
      <PageHeader
        title="Stats"
        description="Top performers across every match. Open a tournament for its own leaderboard."
        actions={data && (
          <>
            <Button variant="outline" onClick={() => window.print()}><Printer /> Save PDF</Button>
            <Button variant="outline" onClick={() => downloadCsv('player-leaderboards.csv', leaderboardExportRows(data))}><Download /> CSV</Button>
          </>
        )}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          {loading && !data ? <LoadingBlock /> : error || !data ? <ErrorState message={error ?? 'No data'} onRetry={reload} /> : <Leaderboards leaders={data} />}
        </div>
        <div className="print-hidden"><StatsChat /></div>
      </div>
    </>
  )
}
