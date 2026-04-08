import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiUrl } from "@/lib/api-base";
import { Link2 } from "lucide-react";

export default function Settings() {
  const [publicBaseUrl, setPublicBaseUrl] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    void fetch(apiUrl("/api/tenant/settings"), { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        setPublicBaseUrl(d.publicBaseUrl || "");
        setNote(d.trackingNote || "");
      })
      .finally(() => setLoading(false));
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const r = await fetch(apiUrl("/api/tenant/settings"), {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publicBaseUrl }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Save failed");
      toast({ title: "Saved", description: "Tracking URLs will use this base." });
      setPublicBaseUrl(j.publicBaseUrl);
    } catch (err: unknown) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-xl">
      <div className="flex items-center gap-2">
        <Link2 className="w-6 h-6 text-primary" />
        <h1 className="text-2xl font-bold tracking-tight">Workspace settings</h1>
      </div>
      <p className="text-sm text-muted-foreground font-mono">
        Tracking uses this API origin automatically in local/dev. Only set a custom public URL if you need a different domain for emails.
      </p>
      <form onSubmit={save} className="space-y-4 border border-border bg-card/50 p-6">
        {loading ? (
          <p className="font-mono text-sm text-muted-foreground">Loading…</p>
        ) : (
          <>
            <div className="space-y-2">
              <Label className="font-mono text-xs uppercase">Public API base URL</Label>
              <Input
                value={publicBaseUrl}
                onChange={(e) => setPublicBaseUrl(e.target.value)}
                placeholder="Leave blank to auto-detect current API URL"
                className="rounded-none font-mono"
              />
              {note && (
                <p className="text-[11px] text-muted-foreground font-mono leading-relaxed">
                  {note}
                </p>
              )}
            </div>
            <Button
              type="submit"
              disabled={saving}
              className="rounded-none font-mono uppercase tracking-wider"
            >
              {saving ? "Saving…" : "Save"}
            </Button>
          </>
        )}
      </form>
    </div>
  );
}
