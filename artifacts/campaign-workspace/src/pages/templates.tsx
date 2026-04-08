import { Link } from "wouter";
import { useGetTemplates, getGetTemplatesQueryKey, useDeleteTemplate } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Plus, FileText, Trash2, Edit2 } from "lucide-react";
import { format } from "date-fns";

export default function Templates() {
  const { data: templates, isLoading } = useGetTemplates({ query: { queryKey: getGetTemplatesQueryKey() } });
  
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const deleteTemplate = useDeleteTemplate({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetTemplatesQueryKey() });
        toast({ title: "Template deleted" });
      }
    }
  });

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <FileText className="w-6 h-6 text-primary" />
            Templates
          </h1>
          <p className="text-muted-foreground font-mono text-sm mt-1 uppercase tracking-wider">Email content management</p>
        </div>
        <Button asChild className="font-mono uppercase tracking-wider text-xs">
          <Link href="/templates/new">
            <Plus className="w-4 h-4 mr-2" /> Create Template
          </Link>
        </Button>
      </div>

      <div className="border border-border bg-card/50 backdrop-blur-sm">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground h-12">Name</TableHead>
              <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground h-12">Subject</TableHead>
              <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground h-12">Variables</TableHead>
              <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground h-12">Updated</TableHead>
              <TableHead className="font-mono text-xs uppercase tracking-wider text-muted-foreground text-right h-12">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={5} className="text-center py-8 font-mono text-muted-foreground uppercase text-xs tracking-wider">Loading templates...</TableCell></TableRow>
            ) : templates?.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center py-12 text-muted-foreground font-mono uppercase text-xs tracking-wider">No templates configured.</TableCell></TableRow>
            ) : (
              templates?.map((template) => (
                <TableRow key={template.id} className="border-border hover:bg-accent/30 transition-colors">
                  <TableCell className="font-medium">{template.name}</TableCell>
                  <TableCell className="text-sm text-muted-foreground truncate max-w-[250px]">{template.subject}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {template.variables.length > 0 ? template.variables.map(v => (
                        <span key={v} className="px-1.5 py-0.5 bg-background border border-border text-[10px] font-mono text-primary">
                          {v}
                        </span>
                      )) : <span className="text-[10px] font-mono text-muted-foreground uppercase">None</span>}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs font-mono text-muted-foreground">
                    {format(new Date(template.updatedAt), 'MMM d, yyyy')}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button variant="outline" size="icon" asChild className="h-8 w-8 rounded-none border-border bg-transparent hover:text-primary hover:border-primary transition-colors">
                        <Link href={`/templates/${template.id}`}><Edit2 className="w-3.5 h-3.5" /></Link>
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        onClick={() => {
                          if (confirm("Delete this template?")) {
                            deleteTemplate.mutate({ id: template.id });
                          }
                        }}
                        disabled={deleteTemplate.isPending}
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
