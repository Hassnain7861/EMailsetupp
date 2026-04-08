import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center animate-in fade-in duration-500">
      <AlertTriangle className="w-16 h-16 text-primary mb-6" />
      <h1 className="text-6xl font-bold font-mono tracking-tighter mb-2 text-foreground">404</h1>
      <p className="text-muted-foreground font-mono uppercase tracking-widest mb-8">System endpoint offline</p>
      <Button asChild className="font-mono uppercase tracking-wider text-xs rounded-none px-8">
        <Link href="/dashboard">Return to dashboard</Link>
      </Button>
    </div>
  );
}
