import type { ComponentType } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  BarChart3,
  Mail,
  Send,
  Shield,
  Zap,
} from "lucide-react";

export default function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div
          className="absolute inset-0 opacity-[0.15]"
          style={{
            backgroundImage: `linear-gradient(rgba(120,120,120,0.08) 1px, transparent 1px),
              linear-gradient(90deg, rgba(120,120,120,0.08) 1px, transparent 1px)`,
            backgroundSize: "64px 64px",
          }}
        />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[min(100%,900px)] h-[420px] bg-primary/5 blur-[100px] rounded-full" />
      </div>

      <header className="border-b border-border/80 backdrop-blur-sm bg-background/80 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 font-semibold tracking-tight text-lg"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Send className="h-4 w-4" />
            </span>
            <span className="font-mono tracking-tighter">PulseMail</span>
          </Link>
          <nav className="flex items-center gap-3">
            <Button variant="ghost" asChild className="rounded-lg font-medium text-muted-foreground">
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild className="rounded-lg shadow-sm">
              <Link href="/signup">
                Get started
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </nav>
        </div>
      </header>

      <main>
        <section className="max-w-6xl mx-auto px-6 pt-20 pb-24 md:pt-28 md:pb-32">
          <p className="text-center text-xs font-mono uppercase tracking-[0.25em] text-primary mb-6">
            Deliverability-first email campaigns
          </p>
          <h1 className="text-center text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-balance max-w-4xl mx-auto leading-[1.1]">
            Send campaigns your team{" "}
            <span className="text-primary">can measure</span>
          </h1>
          <p className="mt-6 text-center text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            One workspace for templates, lists, multi-sender rotation, and open or click
            tracking — built for operators who need clarity, not clutter.
          </p>
          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button size="lg" asChild className="rounded-lg px-8 h-12 text-base shadow-md">
              <Link href="/signup">
                Start free
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild className="rounded-lg px-8 h-12 text-base border-border bg-card/50">
              <Link href="/login">Sign in to workspace</Link>
            </Button>
          </div>
          <p className="mt-8 text-center text-sm text-muted-foreground font-mono">
            New accounts require admin approval — enterprise-grade access control.
          </p>
        </section>

        <section className="border-y border-border bg-card/30">
          <div className="max-w-6xl mx-auto px-6 py-16 md:py-20">
            <h2 className="text-center text-sm font-mono uppercase tracking-widest text-muted-foreground mb-12">
              Everything in one place
            </h2>
            <div className="grid md:grid-cols-3 gap-8 md:gap-10">
              <Feature
                icon={Zap}
                title="Campaign orchestration"
                desc="Draft campaigns, attach templates, and launch sends with controlled pacing across your sender pool."
              />
              <Feature
                icon={BarChart3}
                title="Real engagement metrics"
                desc="Open and click rates scoped to your workspace — percentages you can trust for reporting."
              />
              <Feature
                icon={Shield}
                title="Tenant isolation"
                desc="Your data stays in your workspace. Single sign-on per account with activation after approval."
              />
              <Feature
                icon={Mail}
                title="SMTP you control"
                desc="Bring your own sender identities and daily limits — we rotate responsibly."
              />
              <Feature
                icon={Send}
                title="Tracking that resolves"
                desc="Configure one public API URL for pixels and link wrapping — set it once in settings."
              />
            </div>
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-6 py-20 md:py-28 text-center">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight mb-4">
            Ready to run your next send?
          </h2>
          <p className="text-muted-foreground mb-8 max-w-lg mx-auto">
            Request access and our team will review your signup. You’ll activate via a secure link.
          </p>
          <Button size="lg" asChild className="rounded-lg px-10 h-12">
            <Link href="/signup">Request workspace access</Link>
          </Button>
        </section>
      </main>

      <footer className="border-t border-border py-10">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <span className="font-mono text-xs tracking-wider">© {new Date().getFullYear()} PulseMail</span>
          <div className="flex gap-6">
            <Link href="/login" className="hover:text-foreground transition-colors">
              Sign in
            </Link>
            <Link href="/signup" className="hover:text-foreground transition-colors">
              Sign up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Feature({
  icon: Icon,
  title,
  desc,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  desc: string;
}) {
  return (
    <div className="rounded-xl border border-border/80 bg-card/40 p-6 hover:border-primary/30 transition-colors">
      <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary mb-4">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="font-semibold text-base mb-2">{title}</h3>
      <p className="text-sm text-muted-foreground leading-relaxed">{desc}</p>
    </div>
  );
}
