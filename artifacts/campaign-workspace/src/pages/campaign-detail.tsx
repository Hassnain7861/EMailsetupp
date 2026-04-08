import { useState, useMemo } from "react";
import { useParams, Link } from "wouter";
import { 
  useGetCampaign, 
  getGetCampaignQueryKey, 
  useGetCampaignAnalytics, 
  getGetCampaignAnalyticsQueryKey,
  useSendCampaign,
  useGetTemplates,
  getGetTemplatesQueryKey,
  useGetSenders,
  getGetSendersQueryKey,
  useGetLeads,
  getGetLeadsQueryKey,
} from "@workspace/api-client-react";
import type { Lead, SendResult } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Play, Activity, Mail, MousePointerClick, AlertTriangle, Send, FileText, Users, Shuffle } from "lucide-react";
import { format } from "date-fns";

export default function CampaignDetail() {
  const params = useParams();
  const id = parseInt(params.id || "0");
  
  const { data: campaign, isLoading: isCampaignLoading } = useGetCampaign(id, { query: { enabled: !!id, queryKey: getGetCampaignQueryKey(id) } });
  const { data: analytics, isLoading: isAnalyticsLoading } = useGetCampaignAnalytics(id, { query: { enabled: !!id, queryKey: getGetCampaignAnalyticsQueryKey(id) } });
  const { data: templates } = useGetTemplates({ query: { queryKey: getGetTemplatesQueryKey() } });
  const { data: senders } = useGetSenders({ query: { queryKey: getGetSendersQueryKey() } });
  const { data: leads } = useGetLeads({ query: { queryKey: getGetLeadsQueryKey() } });

  const [isSendOpen, setIsSendOpen] = useState(false);
  const [selectedTemplateIds, setSelectedTemplateIds] = useState<number[]>([]);
  const [delayMs, setDelayMs] = useState(1000);
  /** allPending = server sends to every lead with status pending; pick = explicit leadIds */
  const [recipientMode, setRecipientMode] = useState<"allPending" | "pick">("allPending");
  const [pickedLeadIds, setPickedLeadIds] = useState<number[]>([]);

  const pendingLeads = useMemo(
    () => leads?.filter((l: Lead) => l.status === "pending") ?? [],
    [leads],
  );
  const pendingCount = pendingLeads.length;
  
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const activeSenders = senders?.filter(s => s.isActive) ?? [];

  const sendCampaign = useSendCampaign({
    mutation: {
      onSuccess: (data: SendResult) => {
        queryClient.invalidateQueries({ queryKey: getGetCampaignQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getGetCampaignAnalyticsQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getGetLeadsQueryKey() });
        setIsSendOpen(false);
        toast({ title: "Campaign Started", description: data.message });
      },
      onError: (err: any) => {
        toast({ title: "Error", description: err.message || "Failed to start campaign", variant: "destructive" });
      }
    }
  });

  const toggleTemplate = (tid: number) => {
    setSelectedTemplateIds(prev =>
      prev.includes(tid) ? prev.filter(x => x !== tid) : [...prev, tid]
    );
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedTemplateIds.length === 0) {
      toast({ title: "Error", description: "Select at least one template", variant: "destructive" });
      return;
    }
    if (recipientMode === "allPending" && pendingCount === 0) {
      toast({ title: "Error", description: "No pending leads to send to", variant: "destructive" });
      return;
    }
    if (recipientMode === "pick" && pickedLeadIds.length === 0) {
      toast({ title: "Error", description: "Select at least one lead", variant: "destructive" });
      return;
    }
    sendCampaign.mutate({
      id,
      data: {
        templateIds: selectedTemplateIds,
        delayMs,
        ...(recipientMode === "pick" ? { leadIds: pickedLeadIds } : {}),
      },
    });
  };

  const toggleLeadPick = (leadId: number) => {
    setPickedLeadIds((prev) =>
      prev.includes(leadId) ? prev.filter((x) => x !== leadId) : [...prev, leadId],
    );
  };

  const selectPendingLeadsOnly = () => {
    setPickedLeadIds(pendingLeads.map((l: Lead) => l.id));
  };

  const selectAllLeads = () => {
    if (!leads?.length) return;
    setPickedLeadIds(leads.map((l: Lead) => l.id));
  };

  if (isCampaignLoading || isAnalyticsLoading) {
    return <div className="text-center py-12 font-mono text-muted-foreground uppercase text-xs tracking-wider">Loading campaign telemetry...</div>;
  }

  if (!campaign || !analytics) {
    return <div className="text-center py-12 text-destructive font-mono uppercase text-xs tracking-wider">Campaign not found</div>;
  }

  const splitLabel = selectedTemplateIds.length > 1
    ? `${selectedTemplateIds.length}-way split (${Math.round(100 / selectedTemplateIds.length)}% each)`
    : selectedTemplateIds.length === 1 ? "Single template" : "";

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild className="rounded-none hover:bg-accent h-8 w-8">
          <Link href="/campaigns"><ArrowLeft className="w-4 h-4" /></Link>
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">{campaign.name}</h1>
            <span className={`inline-flex items-center px-2 py-0.5 border text-[10px] font-mono uppercase tracking-widest ${
              campaign.status === 'completed' ? 'bg-green-500/10 text-green-500 border-green-500/20' :
              campaign.status === 'sending' ? 'bg-primary/10 text-primary border-primary/20' :
              campaign.status === 'paused' ? 'bg-orange-500/10 text-orange-500 border-orange-500/20' :
              campaign.status === 'failed' ? 'bg-destructive/10 text-destructive border-destructive/20' :
              'bg-muted text-muted-foreground border-border'
            }`}>
              {campaign.status}
            </span>
          </div>
          <p className="text-muted-foreground font-mono text-xs mt-1">SUBJECT: {campaign.subject}</p>
        </div>
        
        <Dialog open={isSendOpen} onOpenChange={(open) => {
          setIsSendOpen(open);
          if (open && campaign.templateId) {
            setSelectedTemplateIds(prev => prev.length === 0 ? [campaign.templateId!] : prev);
            setRecipientMode("allPending");
            setPickedLeadIds([]);
          }
          if (!open) {
            setRecipientMode("allPending");
            setPickedLeadIds([]);
          }
        }}>
          <DialogTrigger asChild>
            <Button className="font-mono uppercase tracking-wider text-xs" disabled={campaign.status === 'sending'}>
              <Play className="w-4 h-4 mr-2" /> Start Sending
            </Button>
          </DialogTrigger>
          <DialogContent className="border-border rounded-none bg-card sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="font-mono text-primary uppercase tracking-widest text-sm">Launch Campaign</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSend} className="space-y-5 pt-4">

              {/* Recipients */}
              <div className="space-y-3">
                <Label className="font-mono text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                  <Users className="w-3 h-3" /> Recipients
                </Label>
                <RadioGroup
                  value={recipientMode}
                  onValueChange={(v) => {
                    const mode = v as "allPending" | "pick";
                    setRecipientMode(mode);
                    if (mode === "pick" && pickedLeadIds.length === 0 && pendingLeads.length > 0) {
                      setPickedLeadIds(pendingLeads.map((l: Lead) => l.id));
                    }
                  }}
                  className="gap-3"
                >
                  <label className="flex items-start gap-3 rounded-none border border-border bg-background px-3 py-2.5 cursor-pointer hover:bg-accent/20 has-[:focus-visible]:ring-1 has-[:focus-visible]:ring-ring">
                    <RadioGroupItem value="allPending" id="rec-all-pending" className="mt-0.5" />
                    <div className="flex-1 space-y-0.5">
                      <span className="text-sm font-medium">All pending leads</span>
                      <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">
                        {pendingCount} lead{pendingCount !== 1 ? "s" : ""} with status &quot;pending&quot;
                      </p>
                    </div>
                  </label>
                  <label className="flex items-start gap-3 rounded-none border border-border bg-background px-3 py-2.5 cursor-pointer hover:bg-accent/20 has-[:focus-visible]:ring-1 has-[:focus-visible]:ring-ring">
                    <RadioGroupItem value="pick" id="rec-pick" className="mt-0.5" />
                    <div className="flex-1 space-y-1">
                      <span className="text-sm font-medium">Choose leads</span>
                      <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">
                        Pick specific contacts (including already sent, for re-sends)
                      </p>
                    </div>
                  </label>
                </RadioGroup>

                {recipientMode === "pick" && (
                  <div className="space-y-2 pl-1">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 rounded-none font-mono text-[10px] uppercase tracking-wider"
                        onClick={selectPendingLeadsOnly}
                      >
                        Select pending
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 rounded-none font-mono text-[10px] uppercase tracking-wider"
                        onClick={selectAllLeads}
                      >
                        Select all
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 rounded-none font-mono text-[10px] uppercase tracking-wider"
                        onClick={() => setPickedLeadIds([])}
                      >
                        Clear
                      </Button>
                    </div>
                    <ScrollArea className="h-[min(220px,40vh)] border border-border rounded-none">
                      <div className="divide-y divide-border/50 p-0">
                        {(leads ?? []).length === 0 ? (
                          <div className="px-3 py-6 text-center text-xs font-mono text-muted-foreground uppercase tracking-wider">
                            No leads in CRM. Import leads first.
                          </div>
                        ) : (
                          (leads ?? []).map((lead: Lead) => (
                            <label
                              key={lead.id}
                              className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-accent/30 transition-colors"
                            >
                              <Checkbox
                                checked={pickedLeadIds.includes(lead.id)}
                                onCheckedChange={() => toggleLeadPick(lead.id)}
                                className="rounded-none"
                              />
                              <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-sm font-medium truncate">{lead.name}</div>
                                  <div className="text-[10px] font-mono text-muted-foreground truncate">{lead.email}</div>
                                </div>
                                <Badge
                                  variant="outline"
                                  className="shrink-0 rounded-none text-[9px] font-mono uppercase tracking-wider h-5 px-1.5 border-border"
                                >
                                  {lead.status}
                                </Badge>
                              </div>
                            </label>
                          ))
                        )}
                      </div>
                    </ScrollArea>
                    <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">
                      {pickedLeadIds.length} selected
                    </p>
                  </div>
                )}
              </div>

              {/* Template multi-select */}
              <div className="space-y-2">
                <Label className="font-mono text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                  <FileText className="w-3 h-3" /> Templates
                  <span className="text-[10px] text-muted-foreground normal-case font-normal">— select one or more to A/B split</span>
                </Label>
                <div className="border border-border bg-background divide-y divide-border/50 max-h-[200px] overflow-y-auto">
                  {templates?.map(t => (
                    <label
                      key={t.id}
                      className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-accent/30 transition-colors"
                    >
                      <Checkbox
                        checked={selectedTemplateIds.includes(t.id)}
                        onCheckedChange={() => toggleTemplate(t.id)}
                        className="rounded-none"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">{t.name}</div>
                        <div className="text-[10px] font-mono text-muted-foreground truncate">{t.subject}</div>
                      </div>
                    </label>
                  ))}
                </div>
                {selectedTemplateIds.length > 0 && (
                  <div className="flex items-center gap-2 pt-1">
                    {selectedTemplateIds.length > 1 && <Shuffle className="w-3 h-3 text-primary" />}
                    <span className="text-[11px] font-mono text-primary">{splitLabel}</span>
                  </div>
                )}
              </div>

              {/* Senders preview */}
              <div className="space-y-2">
                <Label className="font-mono text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                  <Users className="w-3 h-3" /> Senders
                  <span className="text-[10px] text-muted-foreground normal-case font-normal">— all active senders rotate automatically</span>
                </Label>
                <div className="border border-border bg-background divide-y divide-border/50">
                  {activeSenders.length === 0 ? (
                    <div className="px-3 py-2.5 text-xs font-mono text-destructive uppercase tracking-wider">No active senders configured</div>
                  ) : (
                    activeSenders.map(s => (
                      <div key={s.id} className="flex items-center justify-between px-3 py-2.5">
                        <div>
                          <div className="text-sm font-medium">{s.email}</div>
                          <div className="text-[10px] font-mono text-muted-foreground">{s.name}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-[10px] font-mono text-muted-foreground">Daily limit</div>
                          <div className="text-xs font-mono text-primary">{s.sentToday} / {s.dailyLimit}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Delay */}
              <div className="space-y-2">
                <Label className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Delay Between Sends (ms)</Label>
                <Input 
                  type="number" 
                  min="0" 
                  step="100"
                  value={delayMs} 
                  onChange={e => setDelayMs(parseInt(e.target.value) || 0)} 
                  className="font-mono rounded-none bg-background border-border" 
                />
              </div>

              <DialogFooter className="pt-2">
                <Button 
                  type="submit" 
                  disabled={
                    sendCampaign.isPending ||
                    selectedTemplateIds.length === 0 ||
                    activeSenders.length === 0 ||
                    (recipientMode === "allPending" && pendingCount === 0) ||
                    (recipientMode === "pick" && pickedLeadIds.length === 0)
                  } 
                  className="w-full font-mono uppercase tracking-wider text-xs rounded-none"
                >
                  {sendCampaign.isPending 
                    ? "Starting..." 
                    : selectedTemplateIds.length === 0 
                      ? "Select a Template" 
                      : recipientMode === "allPending" && pendingCount === 0
                        ? "No Pending Leads"
                        : recipientMode === "pick" && pickedLeadIds.length === 0
                          ? "Select Leads"
                          : `Fire — ${recipientMode === "allPending" ? pendingCount : pickedLeadIds.length} lead(s), ${selectedTemplateIds.length} template(s), ${activeSenders.length} sender(s)`}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatBox title="Total Sent" value={(analytics as any).sent} total={(campaign as any).totalLeads} icon={Send} />
        <StatBox title="Opens" value={(analytics as any).opens} rate={(analytics as any).openRate} icon={Mail} />
        <StatBox title="Clicks" value={(analytics as any).clicks} rate={(analytics as any).clickRate} icon={MousePointerClick} />
        <StatBox title="Failed" value={(analytics as any).failed} icon={AlertTriangle} isError />
      </div>

      <Tabs defaultValue="log" className="w-full">
        <TabsList className="bg-background border border-border rounded-none h-12 w-full justify-start p-1">
          <TabsTrigger value="log" className="rounded-none font-mono text-xs uppercase tracking-wider data-[state=active]:bg-primary data-[state=active]:text-primary-foreground h-full px-6">Send Log</TabsTrigger>
          <TabsTrigger value="leads" className="rounded-none font-mono text-xs uppercase tracking-wider data-[state=active]:bg-primary data-[state=active]:text-primary-foreground h-full px-6">Target Leads</TabsTrigger>
        </TabsList>
        <div className="border border-t-0 border-border bg-card/50">
          <TabsContent value="log" className="m-0 border-none outline-none">
            <Table>
              <TableHeader>
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Sent At</TableHead>
                  <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Recipient</TableHead>
                  <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Sender</TableHead>
                  <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Template</TableHead>
                  <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(analytics as any).sendLog?.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-12 text-muted-foreground font-mono uppercase text-xs tracking-wider">No sends logged yet.</TableCell></TableRow>
                ) : (
                  (analytics as any).sendLog?.map((log: any) => (
                    <TableRow key={log.id} className="border-border hover:bg-accent/30 transition-colors">
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {format(new Date(log.sentAt), 'MMM d, HH:mm:ss')}
                      </TableCell>
                      <TableCell className="font-medium text-sm">{log.leadEmail}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{log.senderEmail}</TableCell>
                      <TableCell>
                        {log.templateName ? (
                          <span className="px-1.5 py-0.5 bg-primary/10 border border-primary/20 text-[10px] font-mono text-primary uppercase tracking-wider">
                            {log.templateName}
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-xs font-mono">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <span className={`inline-flex items-center px-2 py-0.5 border text-[10px] font-mono uppercase tracking-widest ${
                          log.status === 'success' ? 'bg-green-500/10 text-green-500 border-green-500/20' : 'bg-destructive/10 text-destructive border-destructive/20'
                        }`}>
                          {log.status}
                        </span>
                        {log.errorMessage && <p className="text-[10px] text-destructive mt-1 font-mono">{log.errorMessage}</p>}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TabsContent>
          <TabsContent value="leads" className="m-0 p-8 border-none outline-none flex items-center justify-center">
            <div className="text-center space-y-2">
              <Activity className="w-8 h-8 text-muted-foreground mx-auto" />
              <p className="font-mono text-muted-foreground uppercase text-xs tracking-wider">View detailed lead status in the Leads CRM.</p>
              <Button variant="outline" asChild className="rounded-none font-mono text-xs uppercase tracking-wider border-border mt-4">
                <Link href={`/leads?campaignId=${campaign.id}`}>Go to Leads</Link>
              </Button>
            </div>
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}

function StatBox({ title, value, total, rate, icon: Icon, isError }: any) {
  return (
    <div className="border border-border bg-card/50 p-4 relative overflow-hidden group">
      <div className="flex items-center justify-between mb-2">
        <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">{title}</span>
        <Icon className={`w-4 h-4 ${isError ? 'text-destructive' : 'text-primary/70'}`} />
      </div>
      <div className="flex items-baseline gap-2">
        <span className={`text-3xl font-bold font-mono tracking-tighter ${isError ? 'text-destructive' : 'text-foreground'}`}>
          {value}
        </span>
        {total !== undefined && <span className="text-sm font-mono text-muted-foreground">/ {total}</span>}
        {rate !== undefined && (
          <span className="text-sm font-mono text-primary ml-auto">
            {Math.min(100, Math.max(0, Number(rate))).toFixed(1)}%
          </span>
        )}
      </div>
      <div className="absolute bottom-0 left-0 h-0.5 bg-primary/20 w-full transform origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-500" />
    </div>
  );
}
