import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { fetchAuthMe, postLogin } from "@/lib/auth-api";
import { useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";

export default function Login() {
  const [, setLoc] = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const { toast } = useToast();
  const qc = useQueryClient();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    try {
      await postLogin(email, password);
      await qc.invalidateQueries({ queryKey: ["auth", "me"] });
      const me = await fetchAuthMe();
      if (me?.user.role === "platform_admin") setLoc("/admin");
      else setLoc("/dashboard");
    } catch (err: unknown) {
      toast({
        title: "Login failed",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="w-full max-w-md border border-border bg-card p-8 space-y-6">
        <Link
          href="/"
          className="flex items-center gap-2 font-mono font-bold text-xl text-primary hover:opacity-90 w-fit"
        >
          <Send className="w-6 h-6" />
          PulseMail
        </Link>
        <p className="text-sm font-mono text-muted-foreground uppercase tracking-wider">
          Sign in to your workspace
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email" className="font-mono text-xs uppercase">
              Email
            </Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-none font-mono"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password" className="font-mono text-xs uppercase">
              Password
            </Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rounded-none font-mono"
            />
          </div>
          <Button
            type="submit"
            disabled={pending}
            className="w-full rounded-none font-mono uppercase tracking-wider"
          >
            {pending ? "Signing in…" : "Sign in"}
          </Button>
        </form>
        <p className="text-center text-sm text-muted-foreground">
          <Link href="/" className="text-muted-foreground hover:text-foreground font-mono text-xs mr-4">
            ← Home
          </Link>
          <Link href="/signup" className="text-primary hover:underline font-mono text-xs uppercase">
            Request access
          </Link>
        </p>
      </div>
    </div>
  );
}
