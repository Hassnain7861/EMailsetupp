import { Link, useLocation } from "wouter";
import { LayoutDashboard, Send, FileText, Users, Mail, Link2, LogOut, Shield } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/auth-context";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const { logout, data } = useAuth();
  const isAdmin = data?.user?.role === "platform_admin";

  const nav = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/campaigns", label: "Campaigns", icon: Send },
    { href: "/templates", label: "Templates", icon: FileText },
    { href: "/leads", label: "Leads", icon: Users },
    { href: "/senders", label: "Senders", icon: Mail },
    { href: "/settings", label: "Tracking URL", icon: Link2 },
    ...(isAdmin ? [{ href: "/admin", label: "Admin Panel", icon: Shield }] : []),
  ];

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground selection:bg-primary selection:text-primary-foreground">
      <aside className="w-64 border-r border-border bg-card flex flex-col">
        <div className="p-6 border-b border-border">
          <Link href="/dashboard" className="flex items-center gap-2 font-mono font-bold text-lg tracking-tighter text-primary hover:opacity-90">
            <Send className="w-5 h-5" />
            <span>PulseMail</span>
          </Link>
        </div>
        <nav className="flex-1 py-4 px-3 space-y-1">
          {nav.map((item) => {
            const active =
              location === item.href ||
              (item.href !== "/dashboard" && location.startsWith(item.href));
            return (
              <Link key={item.href} href={item.href} className={cn(
                "flex items-center gap-3 px-3 py-2 text-sm font-medium transition-colors border border-transparent",
                active ? "bg-accent text-accent-foreground border-border" : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
              )}>
                <item.icon className="w-4 h-4" />
                {item.label}
              </Link>
            )
          })}
        </nav>
        <div className="p-3 border-t border-border">
          <Button
            variant="ghost"
            className="w-full justify-start rounded-none font-mono text-xs uppercase tracking-wider text-muted-foreground"
            onClick={() => {
              void logout().then(() => setLocation("/"));
            }}
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sign out
          </Button>
        </div>
      </aside>
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <div className="flex-1 overflow-auto p-8">
          <div className="max-w-[1400px] mx-auto">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
