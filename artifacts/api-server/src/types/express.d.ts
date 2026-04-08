export type SaasSessionUser = {
  id: number;
  email: string;
  role: "platform_admin" | "tenant_owner";
  status: "pending_activation" | "active" | "suspended";
  tenantId: number | null;
  fullName: string | null;
};

declare global {
  namespace Express {
    interface Request {
      saasUser?: SaasSessionUser;
    }
  }
}

export {};
