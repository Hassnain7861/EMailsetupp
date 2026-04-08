import { useState } from "react";
import { 
  useGetLeads, 
  useGetLead,
  useImportLeads, 
  useCreateLead,
  useDeleteLead,
  getGetLeadQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Search, Upload, Users, Trash2, Filter, Eye, Activity, Mail, MousePointerClick, Send, UserPlus } from "lucide-react";
import { format } from "date-fns";

function LeadDetailDialog({ leadId, open, onOpenChange }: { leadId: number | null, open: boolean, onOpenChange: (open: boolean) => void }) {
  const { data: lead, isLoading } = useGetLead(leadId || 0, { query: { enabled: !!leadId, queryKey: getGetLeadQueryKey(leadId || 0) } });
  
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border rounded-none bg-card sm:max-w-[600px] h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="font-mono text-primary uppercase tracking-widest text-sm">Lead Telemetry</DialogTitle>
        </DialogHeader>
        
        {isLoading || !lead ? (
          <div className="flex-1 flex items-center justify-center font-mono text-xs uppercase tracking-wider text-muted-foreground">
            Loading lead data...
          </div>
        ) : (
          <div className="flex-1 overflow-auto space-y-6 pt-4">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 border border-border bg-background/50">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1">Email</div>
                  <div className="font-medium text-sm truncate">{lead.email}</div>
                </div>
                <div className="p-3 border border-border bg-background/50">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1">Name</div>
                  <div className="font-medium text-sm truncate">{lead.name || 'N/A'}</div>
                </div>
                <div className="p-3 border border-border bg-background/50">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1">Status</div>
                  <span className={`inline-flex items-center px-2 py-0.5 border text-[10px] font-mono uppercase tracking-widest ${
                    lead.status === 'clicked' ? 'bg-green-500/10 text-green-500 border-green-500/20' :
                    lead.status === 'opened' ? 'bg-blue-500/10 text-blue-500 border-blue-500/20' :
                    lead.status === 'sent' ? 'bg-primary/10 text-primary border-primary/20' :
                    lead.status === 'failed' ? 'bg-destructive/10 text-destructive border-destructive/20' :
                    'bg-muted text-muted-foreground border-border'
                  }`}>
                    {lead.status}
                  </span>
                </div>
                <div className="p-3 border border-border bg-background/50">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1">Added</div>
                  <div className="font-mono text-xs text-muted-foreground">{format(new Date(lead.createdAt), 'MMM d, yyyy HH:mm')}</div>
                </div>
              </div>
              
              {Object.keys(lead.customFields || {}).length > 0 && (
                <div>
                  <h3 className="font-mono text-xs uppercase tracking-wider mb-2 flex items-center gap-2">
                    <Filter className="w-3 h-3 text-primary" /> Variables
                  </h3>
                  <div className="p-3 border border-border bg-background/50 grid grid-cols-2 gap-2">
                    {Object.entries(lead.customFields || {}).map(([k, v]) => (
                      <div key={k} className="flex flex-col">
                        <span className="text-[10px] font-mono text-muted-foreground uppercase">{k}</span>
                        <span className="text-xs font-mono truncate" title={String(v)}>{String(v)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h3 className="font-mono text-xs uppercase tracking-wider mb-2 flex items-center gap-2">
                  <Activity className="w-3 h-3 text-primary" /> Activity Log
                </h3>
                <div className="border border-border bg-background/50 divide-y divide-border/50">
                  {lead.activity?.length === 0 ? (
                    <div className="p-4 text-center font-mono text-xs uppercase tracking-wider text-muted-foreground">
                      No activity recorded
                    </div>
                  ) : (
                    lead.activity?.map((act) => (
                      <div key={act.id} className="p-3 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="p-1.5 border border-border bg-card">
                            {act.type === 'sent' && <Send className="w-3 h-3 text-primary" />}
                            {act.type === 'opened' && <Mail className="w-3 h-3 text-blue-400" />}
                            {act.type === 'clicked' && <MousePointerClick className="w-3 h-3 text-green-400" />}
                          </div>
                          <div>
                            <span className="text-xs font-medium uppercase font-mono tracking-wider">{act.type}</span>
                            <div className="text-[10px] text-muted-foreground font-mono mt-0.5">Campaign: {act.campaignName}</div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-[10px] font-mono text-muted-foreground">
                            {format(new Date(act.createdAt), 'MMM d, HH:mm:ss')}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function Leads() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  
  const { data: leads, isLoading } = useGetLeads({
    search: search || undefined,
    status: statusFilter !== "all" ? statusFilter as any : undefined
  }, { query: { queryKey: ["/api/leads", search, statusFilter] } });
  
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [newLead, setNewLead] = useState({ email: "", name: "" });
  const [selectedLeadId, setSelectedLeadId] = useState<number | null>(null);
  
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createLead = useCreateLead({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
        setIsAddOpen(false);
        setNewLead({ email: "", name: "" });
        toast({ title: "Lead added successfully" });
      },
      onError: (err: any) => {
        toast({ title: "Failed to add lead", description: err.message, variant: "destructive" });
      }
    }
  });

  const handleAddLead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLead.email.trim() || !newLead.name.trim()) return;
    createLead.mutate({ data: { email: newLead.email.trim(), name: newLead.name.trim() } });
  };

  const importLeads = useImportLeads({
    mutation: {
      onSuccess: (res) => {
        queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
        setIsImportOpen(false);
        setCsvText("");
        toast({ 
          title: "Import Complete", 
          description: `Imported: ${res.imported}. Skipped: ${res.skipped}. Errors: ${res.errors.length}` 
        });
      },
      onError: (err: any) => {
        toast({ title: "Import Failed", description: err.message, variant: "destructive" });
      }
    }
  });

  const deleteLead = useDeleteLead({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
        toast({ title: "Lead removed" });
      }
    }
  });

  const handleImport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvText.trim()) return;
    importLeads.mutate({ data: { csvText } });
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Users className="w-6 h-6 text-primary" />
            Lead CRM
          </h1>
          <p className="text-muted-foreground font-mono text-sm mt-1 uppercase tracking-wider">Target audience management</p>
        </div>

        <div className="flex items-center gap-2">
          {/* Add Single Lead */}
          <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="font-mono uppercase tracking-wider text-xs rounded-none border-border">
                <UserPlus className="w-4 h-4 mr-2" /> Add Lead
              </Button>
            </DialogTrigger>
            <DialogContent className="border-border rounded-none bg-card sm:max-w-[420px]">
              <DialogHeader>
                <DialogTitle className="font-mono text-primary uppercase tracking-widest text-sm">Add Single Lead</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleAddLead} className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Email</Label>
                  <Input
                    type="email"
                    required
                    placeholder="contact@company.com"
                    value={newLead.email}
                    onChange={e => setNewLead(prev => ({ ...prev, email: e.target.value }))}
                    className="font-mono text-sm rounded-none bg-background border-border"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Name</Label>
                  <Input
                    type="text"
                    required
                    placeholder="Full Name"
                    value={newLead.name}
                    onChange={e => setNewLead(prev => ({ ...prev, name: e.target.value }))}
                    className="font-mono text-sm rounded-none bg-background border-border"
                  />
                </div>
                <DialogFooter className="pt-2">
                  <Button type="submit" disabled={createLead.isPending} className="w-full font-mono uppercase tracking-wider text-xs rounded-none">
                    {createLead.isPending ? "Adding..." : "Add Lead"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          {/* Bulk CSV Import */}
          <Dialog open={isImportOpen} onOpenChange={setIsImportOpen}>
            <DialogTrigger asChild>
              <Button className="font-mono uppercase tracking-wider text-xs">
                <Upload className="w-4 h-4 mr-2" /> Bulk Import
              </Button>
            </DialogTrigger>
            <DialogContent className="border-border rounded-none bg-card sm:max-w-[600px]">
              <DialogHeader>
                <DialogTitle className="font-mono text-primary uppercase tracking-widest text-sm">Import CSV Data</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleImport} className="space-y-4 pt-4">
                <div className="space-y-2">
                  <p className="text-xs font-mono text-muted-foreground">Paste raw CSV data. Must include 'email' header. Example:<br/><span className="text-foreground">email,name,company<br/>test@example.com,John,Acme Corp</span></p>
                  <Textarea 
                    required 
                    value={csvText} 
                    onChange={e => setCsvText(e.target.value)} 
                    className="font-mono text-xs min-h-[250px] rounded-none bg-background border-border whitespace-pre" 
                    placeholder="email,name&#10;..." 
                  />
                </div>
                <DialogFooter className="pt-4">
                  <Button type="submit" disabled={importLeads.isPending} className="w-full font-mono uppercase tracking-wider text-xs rounded-none">
                    {importLeads.isPending ? "Processing..." : "Execute Import"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            placeholder="Search emails or names..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 font-mono rounded-none bg-card/50 border-border"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px] font-mono rounded-none bg-card/50 border-border">
            <Filter className="w-4 h-4 mr-2 text-muted-foreground" />
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent className="rounded-none border-border">
            <SelectItem value="all" className="font-mono text-xs uppercase">All Statuses</SelectItem>
            <SelectItem value="pending" className="font-mono text-xs uppercase">Pending</SelectItem>
            <SelectItem value="sent" className="font-mono text-xs uppercase">Sent</SelectItem>
            <SelectItem value="opened" className="font-mono text-xs uppercase">Opened</SelectItem>
            <SelectItem value="clicked" className="font-mono text-xs uppercase">Clicked</SelectItem>
            <SelectItem value="failed" className="font-mono text-xs uppercase">Failed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="border border-border bg-card/50 backdrop-blur-sm">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground h-12">Contact</TableHead>
              <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground h-12">Status</TableHead>
              <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground h-12">Variables</TableHead>
              <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground h-12">Added</TableHead>
              <TableHead className="w-24 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={5} className="text-center py-8 font-mono text-muted-foreground uppercase text-xs tracking-wider">Loading database...</TableCell></TableRow>
            ) : leads?.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center py-12 text-muted-foreground font-mono uppercase text-xs tracking-wider">No leads match current filters.</TableCell></TableRow>
            ) : (
              leads?.map((lead) => (
                <TableRow key={lead.id} className="border-border hover:bg-accent/30 transition-colors">
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium text-sm">{lead.email}</span>
                      {lead.name && <span className="text-xs text-muted-foreground font-mono">{lead.name}</span>}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className={`inline-flex items-center px-2 py-0.5 border text-[10px] font-mono uppercase tracking-widest ${
                      lead.status === 'clicked' ? 'bg-green-500/10 text-green-500 border-green-500/20' :
                      lead.status === 'opened' ? 'bg-blue-500/10 text-blue-500 border-blue-500/20' :
                      lead.status === 'sent' ? 'bg-primary/10 text-primary border-primary/20' :
                      lead.status === 'failed' ? 'bg-destructive/10 text-destructive border-destructive/20' :
                      'bg-muted text-muted-foreground border-border'
                    }`}>
                      {lead.status}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1 max-w-[250px]">
                      {Object.entries(lead.customFields || {}).map(([k, v]) => (
                        <span key={k} className="px-1.5 py-0.5 bg-background border border-border text-[9px] font-mono text-muted-foreground truncate max-w-[120px]" title={`${k}: ${String(v)}`}>
                          {k}: {String(v)}
                        </span>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs font-mono text-muted-foreground">
                    {format(new Date(lead.createdAt), 'MMM d, yy')}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        onClick={() => setSelectedLeadId(lead.id)}
                        className="h-8 w-8 rounded-none text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        onClick={() => {
                          if (confirm("Delete this lead?")) {
                            deleteLead.mutate({ id: lead.id });
                          }
                        }}
                        disabled={deleteLead.isPending}
                        className="h-8 w-8 rounded-none text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <LeadDetailDialog 
        leadId={selectedLeadId} 
        open={selectedLeadId !== null} 
        onOpenChange={(open) => !open && setSelectedLeadId(null)} 
      />
    </div>
  );
}
