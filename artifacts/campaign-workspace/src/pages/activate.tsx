import { useEffect, useState } from "react";
import { Link } from "wouter";
import { getActivate } from "@/lib/auth-api";
import { Button } from "@/components/ui/button";
import { Send } from "lucide-react";

export default function Activate() {
  const params = new URLSearchParams(
    typeof window !== "undefined" ? window.location.search : "",
  );
  const token = params.get("token") || "";
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setErr("Missing activation token");
      return;
    }
    void getActivate(token)
      .then((r) => setMsg(r.message))
      .catch((e: Error) => setErr(e.message));
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="w-full max-w-md border border-border bg-card p-8 space-y-6 text-center">
        <Send className="w-10 h-10 text-primary mx-auto" />
        <h1 className="font-mono font-bold text-lg uppercase tracking-wider">
          Account activation
        </h1>
        {!token && <p className="text-destructive font-mono text-sm">{err}</p>}
        {token && !msg && !err && (
          <p className="text-muted-foreground font-mono text-sm">Activating…</p>
        )}
        {msg && <p className="text-foreground font-mono text-sm">{msg}</p>}
        {err && token && <p className="text-destructive font-mono text-sm">{err}</p>}
        <Button asChild className="rounded-none font-mono uppercase tracking-wider">
          <Link href="/login">Go to sign in</Link>
        </Button>
      </div>
    </div>
  );
}
