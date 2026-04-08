import { useGetAnalyticsSummary, getGetAnalyticsSummaryQueryKey, useGetRecentActivity, getGetRecentActivityQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity, BarChart3, Mail, MousePointerClick, Send, Users } from "lucide-react";
import { format } from "date-fns";

/** Display rate as 0.0% – 100.0% */
function fmtPct(n: number | undefined | null): string {
  if (n == null || Number.isNaN(Number(n))) return "0.0%";
  const x = Math.min(100, Math.max(0, Number(n)));
  return `${x.toFixed(1)}%`;
}

export default function Dashboard() {
  const { data: summary, isLoading: isSummaryLoading } = useGetAnalyticsSummary({ query: { queryKey: getGetAnalyticsSummaryQueryKey() } });
  const { data: activity, isLoading: isActivityLoading } = useGetRecentActivity({ query: { queryKey: getGetRecentActivityQueryKey() } });

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight mb-2">Command Center</h1>
        <p className="text-muted-foreground font-mono text-sm">SYSTEM ANALYTICS & RECENT DELIVERY EVENTS</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Campaigns" value={summary?.totalCampaigns} icon={BarChart3} loading={isSummaryLoading} />
        <StatCard title="Active Senders" value={summary?.activeSenders} icon={Mail} loading={isSummaryLoading} />
        <StatCard title="Total Leads" value={summary?.totalLeads} icon={Users} loading={isSummaryLoading} />
        <StatCard title="Total Sent" value={summary?.totalSent} icon={Send} loading={isSummaryLoading} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <StatCard title="Avg Open Rate" value={fmtPct(summary?.avgOpenRate)} icon={Activity} loading={isSummaryLoading} />
        <StatCard title="Avg Click Rate" value={fmtPct(summary?.avgClickRate)} icon={MousePointerClick} loading={isSummaryLoading} />
      </div>

      <div className="pt-4">
        <h2 className="text-lg font-mono font-bold tracking-tight mb-4 flex items-center gap-2 uppercase">
          <Activity className="w-4 h-4 text-primary" />
          Recent Activity Feed
        </h2>
        <Card className="border-border rounded-none bg-card/50">
          <div className="divide-y divide-border/50 max-h-[500px] overflow-auto">
            {isActivityLoading ? (
              <div className="p-4 space-y-4">
                {[1,2,3,4].map(i => <Skeleton key={i} className="h-12 w-full bg-accent/20" />)}
              </div>
            ) : !Array.isArray(activity) || activity.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground font-mono text-sm">
                NO RECENT ACTIVITY. SYSTEM IDLE.
              </div>
            ) : (
              activity.map((event) => (
                <div key={event.id} className="p-4 flex items-center justify-between hover:bg-accent/30 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="p-2.5 bg-background border border-border">
                      {event.type === 'sent' && <Send className="w-4 h-4 text-primary" />}
                      {event.type === 'opened' && <Mail className="w-4 h-4 text-blue-400" />}
                      {event.type === 'clicked' && <MousePointerClick className="w-4 h-4 text-green-400" />}
                    </div>
                    <div>
                      <p className="font-medium text-sm">{event.leadEmail}</p>
                      <p className="text-xs text-muted-foreground font-mono mt-0.5">CMP: {event.campaignName}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center px-2 py-0.5 border border-border text-[10px] font-medium bg-accent/50 text-accent-foreground uppercase tracking-widest font-mono">
                      {event.type}
                    </span>
                    <p className="text-xs text-muted-foreground mt-1.5 font-mono">
                      {format(new Date(event.createdAt), 'MMM d, HH:mm:ss')}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, loading }: { title: string; value?: string | number; icon: React.ComponentType<{ className?: string }>; loading: boolean }) {
  return (
    <Card className="border-border bg-card/50 rounded-none shadow-none backdrop-blur-sm">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-xs font-mono font-medium text-muted-foreground uppercase tracking-wider">{title}</CardTitle>
        <Icon className="h-4 w-4 text-primary/70" />
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-8 w-[100px] bg-accent/20" />
        ) : (
          <div className="text-3xl font-bold font-mono tracking-tighter text-foreground">{value ?? 0}</div>
        )}
      </CardContent>
    </Card>
  );
}
