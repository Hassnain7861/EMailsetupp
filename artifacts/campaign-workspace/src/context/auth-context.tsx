import {
  createContext,
  useCallback,
  useContext,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchAuthMe,
  postLogout,
  type AuthMeResponse,
} from "@/lib/auth-api";

type AuthContextValue = {
  data: AuthMeResponse | null | undefined;
  loading: boolean;
  refetch: () => void;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["auth", "me"],
    queryFn: fetchAuthMe,
    retry: false,
  });

  const logout = useCallback(async () => {
    await postLogout();
    await qc.invalidateQueries({ queryKey: ["auth", "me"] });
  }, [qc]);

  const value: AuthContextValue = {
    data: q.data === undefined ? undefined : q.data,
    loading: q.isLoading,
    refetch: q.refetch,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
