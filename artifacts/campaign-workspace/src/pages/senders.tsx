import { useState } from "react";
import { useGetSenders, getGetSendersQueryKey, useCreateSender, useDeleteSender, useTestSender } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiUrl } from "@/lib/api-base";
import { Plus, Trash2, Activity, ShieldCheck, Mail, AlertTriangle, Upload } from "lucide-react";

export default function Senders() {
  const { data: senders, isLoading } = useGetSenders({ query: { queryKey: getGetSendersQueryKey() } });
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [formData, setFormData] = useState({ name: "", email: "", appPassword: "", dailyLimit: 30 });
  const [bulkText, setBulkText] = useState("");
  const [bulkLoading, setBulkLoading] = useState(false);
  
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const createSender = useCreateSender({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetSendersQueryKey() });
        setIsAddOpen(false);
        setFormData({ name: "", email: "", appPassword: "", dailyLimit: 30 });
        toast({ title: "Sender added", description: "The sender account has been added successfully." });
      },
      onError: (err: any) => {
        toast({ title: "Error", description: err.message || "Failed to add sender", variant: "destructive" });
      }
    }
  });

  const deleteSender = useDeleteSender({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetSendersQueryKey() });
        toast({ title: "Sender removed" });
      }
    }
  });

  const testSender = useTestSender({
    mutation: {
      onSuccess: (data) => {
        if (data.success) {
          toast({ title: "Connection Successful", description: data.message });
        } else {
          toast({ title: "Connection Failed", description: data.message, variant: "destructive" });
        }
      }
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createSender.mutate({ data: formData });
  };

  const handleBulkAdd = async () => {
    const lines = bulkText
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#"));

    if (lines.length === 0) {
      toast({ title: "Error", description: "No valid lines found. Use CSV format: name, email, appPassword, dailyLimit", variant: "destructive" });
      return;
    }

    const parsed: { name: string; email: string; appPassword: string; dailyLimit: number }[] = [];
    const errors: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const parts = lines[i].split(",").map((p) => p.trim());
      if (parts.length < 3) {
        errors.push(`Line ${i + 1}: Need at least name, email, appPassword`);
        continue;
      }
      const [name, email, appPassword, limitStr] = parts;
      const dailyLimit = limitStr ? parseInt(limitStr, 10) : 30;
      if (!name || !email || !appPassword) {
        errors.push(`Line ${i + 1}: Missing required fields`);
        continue;
      }
      parsed.push({ name, email, appPassword, dailyLimit: Number.isFinite(dailyLimit) ? dailyLimit : 30 });
    }

    if (errors.length > 0 && parsed.length === 0) {
      toast({ title: "Parse Error", description: errors.join("\n"), variant: "destructive" });
      return;
    }

    setBulkLoading(true);
    try {
      const r = await fetch(apiUrl("/api/senders/bulk"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senders: parsed }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Bulk add failed");

      const failedResults = (j.results || []).filter((x: any) => !x.success);
      if (failedResults.length > 0) {
        const failedMsgs = failedResults.map((x: any) => `${x.email}: ${x.error}`).join(", ");
        toast({
          title: `Added ${j.added}, Failed ${j.failed}`,
          description: failedMsgs,
          variant: j.added > 0 ? "default" : "destructive",
        });
      } else {
        toast({ title: "Bulk Add Complete", description: `Successfully added ${j.added} sender(s).` });
      }

      queryClient.invalidateQueries({ queryKey: getGetSendersQueryKey() });
      if (j.added > 0) {
        setIsBulkOpen(false);
        setBulkText("");
      }
    } catch (e: unknown) {
      toast({ title: "Error", description: e instanceof Error ? e.message : "Bulk add failed", variant: "destructive" });
    } finally {
      setBulkLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Mail className="w-6 h-6 text-primary" />
            Sender Accounts
          </h1>
          <p className="text-muted-foreground font-mono text-sm mt-1 uppercase tracking-wider">Configure SMTP endpoints</p>
        </div>
        <div className="flex items-center gap-2">
          <Dialog open={isBulkOpen} onOpenChange={setIsBulkOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="font-mono uppercase tracking-wider text-xs rounded-none border-border">
                <Upload className="w-4 h-4 mr-2" /> Bulk Add
              </Button>
            </DialogTrigger>
            <DialogContent className="border-border rounded-none bg-card sm:max-w-[560px]">
              <DialogHeader>
                <DialogTitle className="font-mono text-primary uppercase tracking-widest text-sm">Bulk Add Senders</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                    Paste CSV — one sender per line
                  </Label>
                  <Textarea
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    className="font-mono rounded-none bg-background border-border min-h-[180px] text-sm"
                    placeholder={"# Format: name, email, appPassword, dailyLimit (optional)\nJohn Sales, john@example.com, xxxx xxxx xxxx xxxx, 30\nJane Marketing, jane@example.com, yyyy yyyy yyyy yyyy, 50"}
                  />
                  <p className="text-[10px] text-muted-foreground uppercase font-mono tracking-wider">
                    Each line: name, email, app password, daily limit (optional, default 30). Lines starting with # are ignored.
                  </p>
                </div>
                <DialogFooter>
                  <Button
                    onClick={handleBulkAdd}
                    disabled={bulkLoading || !bulkText.trim()}
                    className="w-full font-mono uppercase tracking-wider text-xs rounded-none"
                  >
                    {bulkLoading ? "Adding..." : `Add ${bulkText.split("\n").filter((l) => l.trim() && !l.trim().startsWith("#")).length} Sender(s)`}
                  </Button>
                </DialogFooter>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
            <DialogTrigger asChild>
              <Button className="font-mono uppercase tracking-wider text-xs">
                <Plus className="w-4 h-4 mr-2" /> Add Sender
              </Button>
            </DialogTrigger>
            <DialogContent className="border-border rounded-none bg-card sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle className="font-mono text-primary uppercase tracking-widest text-sm">Add New Sender</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label htmlFor="name" className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Display Name</Label>
                  <Input id="name" required value={formData.name} onChange={e => setFormData(p => ({ ...p, name: e.target.value }))} className="font-mono rounded-none bg-background border-border" placeholder="e.g. John from Sales" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email" className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Gmail Address</Label>
                  <Input id="email" type="email" required value={formData.email} onChange={e => setFormData(p => ({ ...p, email: e.target.value }))} className="font-mono rounded-none bg-background border-border" placeholder="john@example.com" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="appPassword" className="font-mono text-xs uppercase tracking-wider text-muted-foreground">App Password</Label>
                  <Input id="appPassword" type="password" required value={formData.appPassword} onChange={e => setFormData(p => ({ ...p, appPassword: e.target.value }))} className="font-mono rounded-none bg-background border-border" placeholder="16-character app password" />
                  <p className="text-[10px] text-muted-foreground uppercase font-mono tracking-wider">Use an App Password generated in your Google Account security settings.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="dailyLimit" className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Daily Send Limit</Label>
                  <Input id="dailyLimit" type="number" min="1" max="2000" required value={formData.dailyLimit} onChange={e => {
                    const n = parseInt(e.target.value, 10);
                    setFormData((p) => ({
                      ...p,
                      dailyLimit: Number.isFinite(n) ? n : p.dailyLimit,
                    }));
                  }} className="font-mono rounded-none bg-background border-border" />
                </div>
                <DialogFooter className="pt-4">
                  <Button type="submit" disabled={createSender.isPending} className="w-full font-mono uppercase tracking-wider text-xs rounded-none">
                    {createSender.isPending ? "Adding..." : "Add Sender"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="border border-border bg-card/50 backdrop-blur-sm">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground h-12">Account</TableHead>
              <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground h-12">Status</TableHead>
              <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground h-12">Usage Today</TableHead>
              <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground text-right h-12">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={4} className="text-center py-8 font-mono text-muted-foreground uppercase text-xs tracking-wider">Loading system data...</TableCell></TableRow>
            ) : senders?.length === 0 ? (
              <TableRow><TableCell colSpan={4} className="text-center py-12 text-muted-foreground font-mono uppercase text-xs tracking-wider">No senders configured. System requires at least one sender.</TableCell></TableRow>
            ) : (
              senders?.map((sender) => (
                <TableRow key={sender.id} className="border-border hover:bg-accent/30 transition-colors">
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium">{sender.name}</span>
                      <span className="text-xs text-muted-foreground font-mono">{sender.email}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    {sender.isActive ? (
                      <span className="inline-flex items-center gap-1.5 px-2 py-1 bg-primary/10 text-primary text-[10px] font-mono uppercase tracking-widest border border-primary/20">
                        <ShieldCheck className="w-3 h-3" /> Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2 py-1 bg-destructive/10 text-destructive text-[10px] font-mono uppercase tracking-widest border border-destructive/20">
                        <AlertTriangle className="w-3 h-3" /> Inactive
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="w-32 h-1.5 bg-background border border-border overflow-hidden">
                        <div 
                          className="h-full bg-primary" 
                          style={{ width: `${Math.min(100, (sender.sentToday / sender.dailyLimit) * 100)}%` }}
                        />
                      </div>
                      <span className="text-xs font-mono text-muted-foreground whitespace-nowrap">
                        <span className="text-foreground">{sender.sentToday}</span> / {sender.dailyLimit}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={() => testSender.mutate({ id: sender.id })}
                        disabled={testSender.isPending}
                        className="h-8 rounded-none border-border hover:text-primary hover:border-primary transition-colors font-mono text-[10px] tracking-widest uppercase bg-transparent"
                      >
                        <Activity className="w-3 h-3 mr-2" /> Test
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        onClick={() => {
                          if (confirm("Are you sure you want to delete this sender?")) {
                            deleteSender.mutate({ id: sender.id });
                          }
                        }}
                        disabled={deleteSender.isPending}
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
    </div>
  );
}
