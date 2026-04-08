import { useState } from "react";
import { Link } from "wouter";
import { useGetCampaigns, getGetCampaignsQueryKey, useCreateCampaign, useGetTemplates, getGetTemplatesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Plus, Send, BarChart, Settings2 } from "lucide-react";
import { format } from "date-fns";

export default function Campaigns() {
  const { data: campaigns, isLoading } = useGetCampaigns({ query: { queryKey: getGetCampaignsQueryKey() } });
  const { data: templates } = useGetTemplates({ query: { queryKey: getGetTemplatesQueryKey() } });
  
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [formData, setFormData] = useState({ name: "", subject: "", templateId: "" });
  
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const createCampaign = useCreateCampaign({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetCampaignsQueryKey() });
        setIsAddOpen(false);
        setFormData({ name: "", subject: "", templateId: "" });
        toast({ title: "Campaign created" });
      },
      onError: (err: any) => {
        toast({ title: "Error", description: err.message || "Failed to create campaign", variant: "destructive" });
      }
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createCampaign.mutate({ 
      data: {
        name: formData.name,
        subject: formData.subject,
        templateId: formData.templateId ? parseInt(formData.templateId) : null
      } 
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Send className="w-6 h-6 text-primary" />
            Campaigns
          </h1>
          <p className="text-muted-foreground font-mono text-sm mt-1 uppercase tracking-wider">Manage outbound sequences</p>
        </div>
        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogTrigger asChild>
            <Button className="font-mono uppercase tracking-wider text-xs">
              <Plus className="w-4 h-4 mr-2" /> New Campaign
            </Button>
          </DialogTrigger>
          <DialogContent className="border-border rounded-none bg-card sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle className="font-mono text-primary uppercase tracking-widest text-sm">Create Campaign</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label htmlFor="name" className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Internal Name</Label>
                <Input id="name" required value={formData.name} onChange={e => setFormData(p => ({ ...p, name: e.target.value }))} className="font-mono rounded-none bg-background border-border" placeholder="Q3 Outreach" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="subject" className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Email Subject</Label>
                <Input id="subject" required value={formData.subject} onChange={e => setFormData(p => ({ ...p, subject: e.target.value }))} className="font-mono rounded-none bg-background border-border" placeholder="Quick question about {{company}}" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="template" className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Template (Optional)</Label>
                <Select value={formData.templateId} onValueChange={v => setFormData(p => ({ ...p, templateId: v }))}>
                  <SelectTrigger className="font-mono rounded-none bg-background border-border">
                    <SelectValue placeholder="Select a template" />
                  </SelectTrigger>
                  <SelectContent className="rounded-none border-border">
                    {templates?.map(t => (
                      <SelectItem key={t.id} value={t.id.toString()} className="font-mono text-sm">{t.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <DialogFooter className="pt-4">
                <Button type="submit" disabled={createCampaign.isPending} className="w-full font-mono uppercase tracking-wider text-xs rounded-none">
                  {createCampaign.isPending ? "Creating..." : "Create Campaign"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="border border-border bg-card/50 backdrop-blur-sm">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground h-12">Campaign</TableHead>
              <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground h-12">Status</TableHead>
              <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground h-12">Progress</TableHead>
              <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground h-12">Created</TableHead>
              <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground text-right h-12">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={5} className="text-center py-8 font-mono text-muted-foreground uppercase text-xs tracking-wider">Loading campaigns...</TableCell></TableRow>
            ) : campaigns?.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center py-12 text-muted-foreground font-mono uppercase text-xs tracking-wider">No campaigns found. Create one to start.</TableCell></TableRow>
            ) : (
              campaigns?.map((campaign) => (
                <TableRow key={campaign.id} className="border-border hover:bg-accent/30 transition-colors">
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium">{campaign.name}</span>
                      <span className="text-xs text-muted-foreground font-mono truncate max-w-[200px]">{campaign.subject}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className={`inline-flex items-center px-2 py-0.5 border text-[10px] font-mono uppercase tracking-widest ${
                      campaign.status === 'completed' ? 'bg-green-500/10 text-green-500 border-green-500/20' :
                      campaign.status === 'sending' ? 'bg-primary/10 text-primary border-primary/20' :
                      campaign.status === 'paused' ? 'bg-orange-500/10 text-orange-500 border-orange-500/20' :
                      campaign.status === 'failed' ? 'bg-destructive/10 text-destructive border-destructive/20' :
                      'bg-muted text-muted-foreground border-border'
                    }`}>
                      {campaign.status}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="w-24 h-1.5 bg-background border border-border overflow-hidden">
                        <div 
                          className="h-full bg-primary" 
                          style={{ width: `${campaign.totalLeads > 0 ? (campaign.sent / campaign.totalLeads) * 100 : 0}%` }}
                        />
                      </div>
                      <span className="text-xs font-mono text-muted-foreground whitespace-nowrap">
                        <span className="text-foreground">{campaign.sent}</span> / {campaign.totalLeads}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs font-mono text-muted-foreground">
                    {format(new Date(campaign.createdAt), 'MMM d, yyyy')}
                  </TableCell>
                  <TableCell className="text-right">
                    <Link href={`/campaigns/${campaign.id}`} className="inline-flex items-center justify-center whitespace-nowrap rounded-none text-[10px] font-mono uppercase tracking-widest font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-transparent hover:bg-accent hover:text-accent-foreground h-8 px-3 py-2">
                      <Settings2 className="w-3 h-3 mr-2" /> Details
                    </Link>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
