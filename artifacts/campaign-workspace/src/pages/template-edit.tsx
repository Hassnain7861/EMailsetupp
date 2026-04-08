import { useState, useEffect, useRef } from "react";
import { useParams, useLocation, Link } from "wouter";
import { 
  useGetTemplate, 
  getGetTemplateQueryKey, 
  useCreateTemplate, 
  useUpdateTemplate 
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Save, FileCode } from "lucide-react";

export default function TemplateEdit() {
  const params = useParams();
  const [, setLocation] = useLocation();
  const isNew = !params.id || params.id === "new";
  const id = isNew ? 0 : parseInt(params.id!);

  const { data: template, isLoading } = useGetTemplate(id, { 
    query: { enabled: !isNew && !!id, queryKey: getGetTemplateQueryKey(id) } 
  });

  const [formData, setFormData] = useState({ name: "", subject: "", bodyHtml: "" });
  const initialized = useRef(false);

  useEffect(() => {
    if (template && !initialized.current && !isNew) {
      setFormData({ name: template.name, subject: template.subject, bodyHtml: template.bodyHtml });
      initialized.current = true;
    }
  }, [template, isNew]);

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createTemplate = useCreateTemplate({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/templates"] });
        toast({ title: "Template saved" });
        setLocation("/templates");
      },
      onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" })
    }
  });

  const updateTemplate = useUpdateTemplate({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/templates"] });
        queryClient.invalidateQueries({ queryKey: getGetTemplateQueryKey(id) });
        toast({ title: "Template updated" });
        setLocation("/templates");
      },
      onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" })
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isNew) {
      createTemplate.mutate({ data: formData });
    } else {
      updateTemplate.mutate({ id, data: formData });
    }
  };

  const isPending = createTemplate.isPending || updateTemplate.isPending;

  if (!isNew && isLoading) {
    return <div className="text-center py-12 font-mono text-muted-foreground uppercase text-xs tracking-wider">Loading editor...</div>;
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild className="rounded-none hover:bg-accent h-8 w-8">
            <Link href="/templates"><ArrowLeft className="w-4 h-4" /></Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{isNew ? "New Template" : "Edit Template"}</h1>
            <p className="text-muted-foreground font-mono text-xs mt-1 uppercase tracking-wider">Construct email payload</p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 border border-border bg-card/50 p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <Label htmlFor="name" className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Template Name</Label>
            <Input id="name" required value={formData.name} onChange={e => setFormData(p => ({ ...p, name: e.target.value }))} className="font-mono rounded-none bg-background border-border" placeholder="Onboarding Sequence 1" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="subject" className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Subject Line</Label>
            <Input id="subject" required value={formData.subject} onChange={e => setFormData(p => ({ ...p, subject: e.target.value }))} className="font-mono rounded-none bg-background border-border" placeholder="Welcome {{name}}" />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="bodyHtml" className="font-mono text-xs uppercase tracking-wider text-muted-foreground">HTML Body</Label>
            <span className="text-[10px] font-mono text-primary">Use {"{{variable}}"} syntax for personalization</span>
          </div>
          <div className="relative">
            <div className="absolute top-3 left-3 text-muted-foreground/30 pointer-events-none">
              <FileCode className="w-6 h-6" />
            </div>
            <Textarea 
              id="bodyHtml" 
              required 
              value={formData.bodyHtml} 
              onChange={e => setFormData(p => ({ ...p, bodyHtml: e.target.value }))} 
              className="font-mono text-sm min-h-[400px] rounded-none bg-background border-border pl-12 py-4 leading-relaxed" 
              placeholder="<p>Hi {{name}},</p><br/><p>Thanks for joining...</p>" 
            />
          </div>
        </div>

        <div className="flex justify-end pt-4 border-t border-border">
          <Button type="submit" disabled={isPending} className="font-mono uppercase tracking-wider text-xs rounded-none px-8">
            <Save className="w-4 h-4 mr-2" /> {isPending ? "Saving..." : "Save Template"}
          </Button>
        </div>
      </form>
    </div>
  );
}
