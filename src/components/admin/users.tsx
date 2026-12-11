"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "./api";
import { btn, Field, inputCls, Notice } from "./ui";

type Branch = { id: string; name: string };
type User = { id: string; username: string; name: string; role: string; branchId: string | null; isActive: boolean; devices: number };
type Me = { id: string; role: string };

const ROLE_LABEL: Record<string, string> = { SUPER_ADMIN: "Super admin", OWNER: "Owner", CASHIER: "Cashier" };
// mirrors canManage() in src/lib/auth.ts (the API enforces it; this only hides what would be refused)
const manageable = (me: Me, role: string) => me.role === "SUPER_ADMIN" || (me.role === "OWNER" && role !== "SUPER_ADMIN");
const rolesFor = (me: Me) => (me.role === "SUPER_ADMIN" ? ["CASHIER", "OWNER", "SUPER_ADMIN"] : ["CASHIER", "OWNER"]);

type Msg = { tone: "ok" | "error"; text: string } | null;

export function UserManager({ users, branches, me }: { users: User[]; branches: Branch[]; me: Me }) {
  const router = useRouter();
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const branchName = (id: string | null) => branches.find((b) => b.id === id)?.name.replace(/^University of Jordan — /, "") ?? "All branches";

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
            {users.map((u) => {
              const can = manageable(me, u.role);
              return [
                <tr key={u.id} className={u.isActive ? "" : "text-muted"}>
                  <td className="p-3">
                    <span className="font-semibold">{u.name}</span>
                    {u.id === me.id && <span className="ms-2 rounded bg-paper-2 px-1.5 py-0.5 text-xs text-muted">you</span>}
                    <span className="block text-xs text-muted">{u.username}{!u.isActive && " · deactivated"}</span>
                  </td>
                  <td className="p-3">{ROLE_LABEL[u.role] ?? u.role}</td>
                  <td className="p-3">{branchName(u.branchId)}</td>
                  <td className="tabular p-3">{u.devices}</td>
                  <td className="p-3">
                    {can && (
                      <div className="flex flex-wrap justify-end gap-2">
                        <button className={btn("quiet")} disabled={busy} aria-expanded={editing === u.id} onClick={() => setEditing(editing === u.id ? null : u.id)}>
                          {editing === u.id ? "Close" : "Edit"}
                        </button>
                        <button className={btn("quiet")} disabled={busy || !u.devices} onClick={() => run(api("PATCH", `/api/admin/users/${u.id}`, { revokeSessions: true }), `${u.username} signed out of all devices`)}>
                          Sign out devices
                        </button>
                        {u.id !== me.id && (
                          <button className={btn(u.isActive ? "danger" : "quiet")} disabled={busy} onClick={() => run(api("PATCH", `/api/admin/users/${u.id}`, { isActive: !u.isActive }), `${u.username} ${u.isActive ? "deactivated" : "activated"}`)}>
                            {u.isActive ? "Deactivate" : "Activate"}
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>,
                editing === u.id && (
                  <tr key={`${u.id}-edit`} className="bg-paper-2/60">
                    <td colSpan={5} className="p-4">
                      <UserEditor
                        user={u}
                        me={me}
                        branches={branches}
                        busy={busy}
                        onSave={async (body, ok) => (await run(api("PATCH", `/api/admin/users/${u.id}`, body), ok)) && setEditing(null)}
                      />
                    </td>
                  </tr>
                ),
              ];
            })}
          </tbody>
        </table>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <form onSubmit={create} className="space-y-4 rounded-xl border border-line bg-card p-5">
          <h2 className="text-lg font-semibold">Add a user</h2>
          <UserFields me={me} branches={branches} />
          <Field label="Password" hint="At least 8 characters">
            <input name="password" type="password" required minLength={8} autoComplete="new-password" className={inputCls} />
          </Field>
          <button className={btn("primary")} disabled={busy}>Create user</button>
        </form>
        <ChangeMyPassword run={run} busy={busy} />
      </div>
    </div>
  );
}

/** Name, username, role, branch. Uncontrolled inputs so the same block serves "add" (FormData) and "edit". */
function UserFields({ me, branches, user }: { me: Me; branches: Branch[]; user?: User }) {
  const [role, setRole] = useState(user?.role ?? "CASHIER");
  const roles = rolesFor(me);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Display name"><input name="name" required maxLength={60} defaultValue={user?.name} className={inputCls} /></Field>
      <Field label="Username" hint="Lowercase letters, digits, dot, dash">
        <input name="username" required pattern="[a-z0-9._\-]{3,40}" autoCapitalize="none" autoComplete="off" defaultValue={user?.username} className={inputCls} />
      </Field>
      <Field label="Role">
        <select name="role" value={role} onChange={(e) => setRole(e.target.value)} disabled={user?.id === me.id} className={inputCls}>
          {roles.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </select>
      </Field>
      {role === "CASHIER" && (
        <Field label="Branch">
          <select name="branchId" required defaultValue={user?.branchId ?? undefined} className={inputCls}>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </Field>
      )}
    </div>
  );
}

function UserEditor({ user, me, branches, busy, onSave }: { user: User; me: Me; branches: Branch[]; busy: boolean; onSave: (body: Record<string, unknown>, ok: string) => void }) {
  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const body: Record<string, unknown> = { name: f.name, username: f.username };
    if (f.role && (f.role !== user.role || (f.branchId ?? null) !== user.branchId)) Object.assign(body, { role: f.role, branchId: f.branchId });
    if (f.password) body.password = f.password;
    onSave(body, `Saved ${f.username}${f.password ? "; password reset and signed out everywhere" : ""}`);
  }
  return (
    <form onSubmit={save} className="max-w-3xl space-y-4">
      <UserFields me={me} branches={branches} user={user} />
      <Field label="New password" hint="Leave empty to keep the current one. Setting one signs the user out of every device.">
        <input name="password" type="password" minLength={8} autoComplete="new-password" className={inputCls} />
      </Field>
      <button className={btn("primary")} disabled={busy}>Save changes</button>
    </form>
  );
}

function ChangeMyPassword({ run, busy }: { run: (p: ReturnType<typeof api>, ok: string) => Promise<boolean>; busy: boolean }) {
  const [err, setErr] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    if (f.password !== f.confirm) return setErr("The new passwords don't match");
    setErr("");
    if (await run(api("PATCH", "/api/admin/me", { currentPassword: f.currentPassword, password: f.password }), "Your password is changed; other devices were signed out")) form.reset();
  }
  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-line bg-card p-5">
      <h2 className="text-lg font-semibold">Change my password</h2>
      <Field label="Current password"><input name="currentPassword" type="password" required autoComplete="current-password" className={inputCls} /></Field>
      <Field label="New password" hint="At least 8 characters"><input name="password" type="password" required minLength={8} autoComplete="new-password" className={inputCls} /></Field>
      <Field label="Repeat new password"><input name="confirm" type="password" required minLength={8} autoComplete="new-password" className={inputCls} /></Field>
      {err && <Notice tone="error">{err}</Notice>}
      <button className={btn("primary")} disabled={busy}>Change password</button>
    </form>
  );
}
