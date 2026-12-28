"use client";

import { useState } from "react";
import { useI18n } from "@/components/I18nProvider";
import { createUserAction, type UserListItem } from "@/lib/actions/users";
import { formatDateTime } from "@/lib/format";
import { getUserRoleLabel } from "@/lib/i18n";

type Props = {
  initialUsers: UserListItem[];
};

export function UserManagement({ initialUsers }: Props) {
  const { locale, t } = useI18n();
  const [users, setUsers] = useState(initialUsers);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setSuccess(null);

    const form = event.currentTarget;
    const formData = new FormData(form);
    const result = await createUserAction(formData);

    if (!result.ok) {
      setError(result.error);
      setPending(false);
      return;
    }

    setUsers((prev) => [...prev, result.user]);
    setSuccess(t.settings.userCreated(result.user.email));
    form.reset();
    setPending(false);
  }

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
        <h2 className="text-sm font-semibold text-zinc-200">
          {t.settings.createUserTitle}
        </h2>
        <p className="mt-1 text-sm text-zinc-400">
          {t.settings.createUserSubtitle}
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                {t.settings.email}
              </span>
              <input
                name="email"
                type="email"
                required
                autoComplete="off"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-accent focus:outline-none"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                {t.settings.nameOptional}
              </span>
              <input
                name="name"
                type="text"
                autoComplete="off"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-accent focus:outline-none"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                {t.settings.password}
              </span>
              <input
                name="password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-accent focus:outline-none"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                {t.settings.role}
              </span>
              <select
                name="role"
                defaultValue="viewer"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:border-accent focus:outline-none"
              >
                <option value="viewer">{t.roles.viewerReadOnly}</option>
                <option value="admin">{t.roles.admin}</option>
              </select>
            </label>
          </div>

          {error && (
            <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
              {error}
            </p>
          )}
          {success && (
            <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
              {success}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="btn-primary rounded-lg px-4 py-2 text-sm disabled:opacity-60"
          >
            {pending ? t.common.creating : t.settings.createUserButton}
          </button>
        </form>
      </section>

      <section className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
        <div className="border-b border-zinc-800 px-4 py-3">
          <h2 className="text-sm font-semibold text-zinc-200">
            {t.settings.usersTitle}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-zinc-800 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                <th className="px-4 py-3">{t.settings.email}</th>
                <th className="px-4 py-3">{t.settings.nameLabel}</th>
                <th className="px-4 py-3">{t.settings.role}</th>
                <th className="px-4 py-3">{t.settings.created}</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr
                  key={user.id}
                  className="border-b border-zinc-800/60 even:bg-zinc-900/50"
                >
                  <td className="px-4 py-2.5 text-zinc-200">{user.email}</td>
                  <td className="px-4 py-2.5 text-zinc-400">{user.name ?? "—"}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`rounded px-2 py-0.5 text-xs ${
                        user.role === "admin"
                          ? "bg-accent/15 text-accent"
                          : "bg-zinc-800 text-zinc-300"
                      }`}
                    >
                      {getUserRoleLabel(user.role, locale)}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-zinc-500">
                    {formatDateTime(user.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
