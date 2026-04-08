import { useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { postSignup } from "@/lib/auth-api";
import { Send } from "lucide-react";

export default function Signup() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [pending, setPending] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    try {
      await postSignup({ email, password, fullName, companyName });
      toast({
        title: "Request submitted",
        description:
          "A platform administrator will review your signup. You will receive an activation link after approval.",
      });
    } catch (err: unknown) {
      toast({
        title: "Signup failed",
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
          Request a workspace — admin approval required
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label className="font-mono text-xs uppercase">Full name</Label>
            <Input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="rounded-none font-mono"
            />
          </div>
          <div className="space-y-2">
            <Label className="font-mono text-xs uppercase">Company</Label>
            <Input
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="rounded-none font-mono"
            />
          </div>
          <div className="space-y-2">
            <Label className="font-mono text-xs uppercase">Email</Label>
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-none font-mono"
            />
          </div>
          <div className="space-y-2">
            <Label className="font-mono text-xs uppercase">Password (min 8)</Label>
            <Input
              type="password"
              required
              minLength={8}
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
            {pending ? "Submitting…" : "Submit request"}
          </Button>
        </form>
        <p className="text-center text-sm space-x-4">
          <Link href="/" className="text-muted-foreground hover:text-foreground font-mono text-xs">
            Home
          </Link>
          <Link href="/login" className="text-primary hover:underline font-mono text-xs uppercase">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
