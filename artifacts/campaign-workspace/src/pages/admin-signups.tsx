import { useEffect, useState, useCallback } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/auth-context";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiUrl } from "@/lib/api-base";
import {
  Shield,
  UserPlus,
  Copy,
  Check,
  Clock,
  ShieldCheck,
  ShieldOff,
  Users,
} from "lucide-react";

type SignupRow = {
  id: number;
  email: string;
  fullName: string;
  companyName: string;
  status: string;
  createdAt: string;
};

type UserRow = {
  id: number;
  email: string;
  fullName: string | null;
  role: string;
  status: string;
  tenantId: number | null;
  activationUrl: string | null;
  activationExpiresAt: string | null;
  createdAt: string;
};

export default function AdminSignups() {
  const { logout, data: authData } = useAuth();
  const [, setLoc] = useLocation();

  // Guard: only platform_admin may access this page
  if (authData && authData.user.role !== "platform_admin") {
    setLoc("/dashboard");
    return null;
  }
  const [rows, setRows] = useState<SignupRow[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [usersLoading, setUsersLoading] = useState(true);
  const [publicBase, setPublicBase] = useState("");
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [registerForm, setRegisterForm] = useState({
    email: "",
    password: "",
    fullName: "",
    companyName: "",
  });
  const [registering, setRegistering] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const { toast } = useToast();

  const loadSignups = useCallback(() => {
    void fetch(apiUrl("/api/admin/signups"), { credentials: "include" })
      .then((r) => r.json())
      .then(setRows)
      .finally(() => setLoading(false));
  }, []);

  const loadUsers = useCallback(() => {
    void fetch(apiUrl("/api/admin/users"), { credentials: "include" })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setUsers(data);
      })
      .finally(() => setUsersLoading(false));
  }, []);

  useEffect(() => {
    loadSignups();
    loadUsers();
  }, [loadSignups, loadUsers]);

  const approve = async (id: number) => {
    try {
      const r = await fetch(apiUrl(`/api/admin/signups/${id}/approve`), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          publicBase.trim() ? { publicBaseUrl: publicBase.trim() } : {},
        ),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Approve failed");
      toast({
        title: "Approved",
        description: j.activationUrl
          ? `Activation link generated — copy it from the Users tab.`
          : "Tenant created.",
      });
      loadSignups();
      loadUsers();
    } catch (e: unknown) {
      toast({
        title: "Error",
        description: e instanceof Error ? e.message : "Failed",
        variant: "destructive",
      });
    }
  };

  const reject = async (id: number) => {
    try {
      const r = await fetch(apiUrl(`/api/admin/signups/${id}/reject`), {
        method: "POST",
        credentials: "include",
      });
      if (!r.ok) throw new Error("Reject failed");
      toast({ title: "Rejected" });
      loadSignups();
    } catch {
      toast({ title: "Error", variant: "destructive" });
    }
  };

  const registerUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegistering(true);
    try {
      const r = await fetch(apiUrl("/api/admin/users"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...registerForm,
          ...(publicBase.trim() ? { publicBaseUrl: publicBase.trim() } : {}),
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Registration failed");
      toast({
        title: "User Registered",
        description: "Copy the activation link from the Users tab to send to them.",
      });
      setIsRegisterOpen(false);
      setRegisterForm({ email: "", password: "", fullName: "", companyName: "" });
      loadUsers();
    } catch (e: unknown) {
      toast({
        title: "Error",
        description: e instanceof Error ? e.message : "Failed",
        variant: "destructive",
      });
    } finally {
      setRegistering(false);
    }
  };

  const copyLink = (userId: number, url: string) => {
    navigator.clipboard.writeText(url).then(() => {
      setCopiedId(userId);
      toast({ title: "Copied", description: "Activation link copied to clipboard." });
      setTimeout(() => setCopiedId(null), 2000);
    });
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case "active":
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-emerald-500/10 text-emerald-400 text-[10px] font-mono uppercase tracking-widest border border-emerald-500/20">
            <ShieldCheck className="w-3 h-3" /> Active
          </span>
        );
      case "pending_activation":
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-amber-500/10 text-amber-400 text-[10px] font-mono uppercase tracking-widest border border-amber-500/20">
            <Clock className="w-3 h-3" /> Pending
          </span>
        );
      case "suspended":
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-red-500/10 text-red-400 text-[10px] font-mono uppercase tracking-widest border border-red-500/20">
            <ShieldOff className="w-3 h-3" /> Suspended
          </span>
        );
      default:
        return (
          <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Shield className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold font-mono tracking-tight">
              Admin Panel
            </h1>
            <p className="text-sm text-muted-foreground font-mono uppercase tracking-wider">
              Manage signups and users
            </p>
          </div>
        </div>
        <Dialog open={isRegisterOpen} onOpenChange={setIsRegisterOpen}>
          <DialogTrigger asChild>
            <Button className="font-mono uppercase tracking-wider text-xs">
              <UserPlus className="w-4 h-4 mr-2" /> Register User
            </Button>
          </DialogTrigger>
          <DialogContent className="border-border rounded-none bg-card sm:max-w-[480px]">
            <DialogHeader>
              <DialogTitle className="font-mono text-primary uppercase tracking-widest text-sm">
                Register New User
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={registerUser} className="space-y-4 pt-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                    Full Name
                  </Label>
                  <Input
                    required
                    value={registerForm.fullName}
                    onChange={(e) =>
                      setRegisterForm((p) => ({ ...p, fullName: e.target.value }))
                    }
                    className="font-mono rounded-none bg-background border-border"
                    placeholder="John Doe"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                    Company Name
                  </Label>
                  <Input
                    required
                    value={registerForm.companyName}
                    onChange={(e) =>
                      setRegisterForm((p) => ({ ...p, companyName: e.target.value }))
                    }
                    className="font-mono rounded-none bg-background border-border"
                    placeholder="Acme Inc"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  Email
                </Label>
                <Input
                  type="email"
                  required
                  value={registerForm.email}
                  onChange={(e) =>
                    setRegisterForm((p) => ({ ...p, email: e.target.value }))
                  }
                  className="font-mono rounded-none bg-background border-border"
                  placeholder="user@example.com"
                />
              </div>
              <div className="space-y-2">
                <Label className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  Password
                </Label>
                <Input
                  type="password"
                  required
                  minLength={8}
                  value={registerForm.password}
                  onChange={(e) =>
                    setRegisterForm((p) => ({ ...p, password: e.target.value }))
                  }
                  className="font-mono rounded-none bg-background border-border"
                  placeholder="Min 8 characters"
                />
              </div>
              <DialogFooter className="pt-4">
                <Button
                  type="submit"
                  disabled={registering}
                  className="w-full font-mono uppercase tracking-wider text-xs rounded-none"
                >
                  {registering ? "Registering..." : "Register & Generate Activation Link"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="border border-border bg-card/50 p-4 space-y-2">
        <Label className="font-mono text-xs uppercase text-muted-foreground">
          Default public API URL (tracking links)
        </Label>
        <Input
          placeholder="Leave blank to auto-detect current API URL"
          value={publicBase}
          onChange={(e) => setPublicBase(e.target.value)}
          className="rounded-none font-mono text-sm"
        />
        <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">
          Used when approving signups or registering users. Leave blank for auto-detect.
        </p>
      </div>

      <Tabs defaultValue="users" className="w-full">
        <TabsList className="bg-transparent border border-border rounded-none p-0 h-auto">
          <TabsTrigger
            value="users"
            className="rounded-none font-mono text-xs uppercase tracking-wider data-[state=active]:bg-accent px-6 py-2.5"
          >
            <Users className="w-3.5 h-3.5 mr-2" />
            Registered Users ({users.length})
          </TabsTrigger>
          <TabsTrigger
            value="signups"
            className="rounded-none font-mono text-xs uppercase tracking-wider data-[state=active]:bg-accent px-6 py-2.5"
          >
            <Clock className="w-3.5 h-3.5 mr-2" />
            Pending Signups ({rows.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-4">
          <div className="border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="font-mono text-xs uppercase">User</TableHead>
                  <TableHead className="font-mono text-xs uppercase">Role</TableHead>
                  <TableHead className="font-mono text-xs uppercase">Status</TableHead>
                  <TableHead className="font-mono text-xs uppercase">Created</TableHead>
                  <TableHead className="font-mono text-xs uppercase text-right">
                    Activation Link
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {usersLoading ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-center font-mono text-sm py-8 text-muted-foreground"
                    >
                      Loading…
                    </TableCell>
                  </TableRow>
                ) : users.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-center text-muted-foreground font-mono text-sm py-8"
                    >
                      No users registered yet
                    </TableCell>
                  </TableRow>
                ) : (
                  users.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium text-sm">
                            {u.fullName || "—"}
                          </span>
                          <span className="text-xs text-muted-foreground font-mono">
                            {u.email}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
                          {u.role === "platform_admin" ? "Admin" : "Tenant Owner"}
                        </span>
                      </TableCell>
                      <TableCell>{statusBadge(u.status)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground font-mono">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        {u.activationUrl ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => copyLink(u.id, u.activationUrl!)}
                            className="h-7 rounded-none border-border hover:text-primary hover:border-primary transition-colors font-mono text-[10px] tracking-widest uppercase bg-transparent"
                          >
                            {copiedId === u.id ? (
                              <>
                                <Check className="w-3 h-3 mr-1.5" /> Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3 mr-1.5" /> Copy Link
                              </>
                            )}
                          </Button>
                        ) : u.status === "active" ? (
                          <span className="text-[10px] font-mono text-muted-foreground uppercase">
                            Activated
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono text-muted-foreground uppercase">
                            —
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="signups" className="mt-4">
          <div className="border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="font-mono text-xs uppercase">Email</TableHead>
                  <TableHead className="font-mono text-xs uppercase">Name</TableHead>
                  <TableHead className="font-mono text-xs uppercase">Company</TableHead>
                  <TableHead className="font-mono text-xs uppercase text-right">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="text-center font-mono text-sm py-8"
                    >
                      Loading…
                    </TableCell>
                  </TableRow>
                ) : rows.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="text-center text-muted-foreground font-mono text-sm py-8"
                    >
                      No pending requests
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono text-sm">{s.email}</TableCell>
                      <TableCell>{s.fullName}</TableCell>
                      <TableCell>{s.companyName}</TableCell>
                      <TableCell className="text-right space-x-2">
                        <Button
                          size="sm"
                          variant="default"
                          className="rounded-none font-mono text-[10px] uppercase"
                          onClick={() => approve(s.id)}
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="rounded-none font-mono text-[10px] uppercase"
                          onClick={() => reject(s.id)}
                        >
                          Reject
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
