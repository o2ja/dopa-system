"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "./api";
import { btn, Field, inputCls, Notice } from "./ui";

type Branch = { id: string; name: string };
type User = { id: string; username: string; name: string; role: string; branchId: string | null; isActive: boolean; devices: number };

const ROLE_LABEL: Record<string, string> = { OWNER: "Owner", MANAGER: "Manager", CASHIER: "Cashier" };

export function UserManager({ users, branches }: { users: User[]; branches: Branch[] }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [role, setRole] = useState("CASHIER");
  const [busy, setBusy] = useState(false);
  const branchName = (id: string | null) => branches.find((b) => b.id === id)?.name ?? "All branches";

  async function run(p: ReturnType<typeof api>, ok: string) {
    setBusy(true);
    const r = await p;
    setBusy(false);
    setMsg(r.ok ? { tone: "ok", text: ok } : { tone: "error", text: r.error ?? "Failed" });
    if (r.ok) router.refresh();
    return r.ok;
  }

  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form));
    if (await run(api("POST", "/api/admin/users", f), `Created ${f.username}`)) form.reset();
  }

  const resetPassword = (u: User) => {
    const password = prompt(`New password for ${u.username} (8+ characters):`);
    if (password) run(api("PATCH", `/api/admin/users/${u.id}`, { password }), `Password reset for ${u.username}; signed out everywhere`);
  };

  return (
    <div className="space-y-10">
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <div className="overflow-x-auto rounded-xl border border-line bg-card">
        <table className="w-full min-w-[44rem] text-sm">
          <thead className="text-left text-xs text-muted">
            <tr className="border-b border-line">
              <th className="p-3 font-medium">User</th>
              <th className="p-3 font-medium">Role</th>
              <th className="p-3 font-medium">Branch</th>
              <th className="p-3 font-medium">Signed-in devices</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((u) => (
              <tr key={u.id} className={u.isActive ? "" : "text-muted"}>
                <td className="p-3">
                  <span className="font-semibold">{u.name}</span>
                  <span className="block text-xs text-muted">{u.username}{!u.isActive && " · deactivated"}</span>
                </td>
                <td className="p-3">{ROLE_LABEL[u.role] ?? u.role}</td>
                <td className="p-3">{branchName(u.branchId)}</td>
                <td className="tabular p-3">{u.devices}</td>
                <td className="p-3">
                  <div className="flex flex-wrap justify-end gap-2">
                    <button className={btn("quiet")} disabled={busy} onClick={() => resetPassword(u)}>Reset password</button>
                    <button className={btn("quiet")} disabled={busy || !u.devices} onClick={() => run(api("PATCH", `/api/admin/users/${u.id}`, { revokeSessions: true }), `${u.username} signed out of all devices`)}>
                      Sign out devices
                    </button>
                    <button className={btn(u.isActive ? "danger" : "quiet")} disabled={busy} onClick={() => run(api("PATCH", `/api/admin/users/${u.id}`, { isActive: !u.isActive }), `${u.username} ${u.isActive ? "deactivated" : "activated"}`)}>
                      {u.isActive ? "Deactivate" : "Activate"}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form onSubmit={create} className="max-w-2xl space-y-4 rounded-xl border border-line bg-card p-5">
        <h2 className="text-lg font-semibold">Add a user</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name"><input name="name" required maxLength={60} className={inputCls} /></Field>
          <Field label="Username" hint="Lowercase letters, digits, dot, dash"><input name="username" required pattern="[a-z0-9._\-]{3,40}" autoCapitalize="none" className={inputCls} /></Field>
          <Field label="Role">
            <select name="role" value={role} onChange={(e) => setRole(e.target.value)} className={inputCls}>
              <option value="CASHIER">Cashier</option>
              <option value="MANAGER">Manager</option>
              <option value="OWNER">Owner</option>
            </select>
          </Field>
          {role === "CASHIER" && (
            <Field label="Branch">
              <select name="branchId" required className={inputCls}>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </Field>
          )}
          <Field label="Password" hint="At least 8 characters"><input name="password" type="password" required minLength={8} autoComplete="new-password" className={inputCls} /></Field>
        </div>
        <button className={btn("primary")} disabled={busy}>Create user</button>
      </form>
    </div>
  );
}
