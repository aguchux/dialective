'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Search, Smartphone } from 'lucide-react';
import { AdminShell } from '@/components/admin/AdminShell';
import {
  AdminAppInstallationRow,
  AppInstallPlatform,
  normalizeErrorMessage,
  useGetAdminAppInstallationsSummaryQuery,
  useListAdminAppInstallationsQuery,
} from '@/store/api';

const platforms: ('ALL' | AppInstallPlatform)[] = ['ALL', 'ANDROID', 'IOS'];
const PAGE_SIZE = 25;

export default function AdminAppInstallsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [platform, setPlatform] = useState<'ALL' | AppInstallPlatform>('ALL');
  const summary = useGetAdminAppInstallationsSummaryQuery();
  const { data, isLoading, isFetching, error } = useListAdminAppInstallationsQuery({
    page,
    pageSize: PAGE_SIZE,
    search: search.trim() || undefined,
    ...(platform !== 'ALL' ? { platform } : {}),
  });
  const rows = data?.items ?? [];
  const s = summary.data;

  return (
    <AdminShell>
      <div className="grid gap-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-black">App installs</h1>
            <p className="mt-2 max-w-4xl text-muted">
              Trainers who have signed in on the mobile app. Each row is one install on one device;
              the app reports itself on sign-in and when it returns to the foreground, so “last
              seen” is the last time that device opened the app.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="grid gap-1 text-sm font-bold">
              Search
              <span className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  className="min-h-10 w-full rounded-lg border border-line bg-white py-2 pl-9 pr-3 font-normal outline-none focus:border-accent sm:w-64"
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Name or email"
                  value={search}
                />
              </span>
            </label>
            <label className="grid gap-1 text-sm font-bold">
              Platform
              <select
                className="min-h-10 rounded-lg border border-line bg-white px-3"
                onChange={(event) => {
                  setPlatform(event.target.value as typeof platform);
                  setPage(1);
                }}
                value={platform}
              >
                {platforms.map((item) => (
                  <option key={item} value={item}>
                    {item === 'ALL' ? 'All' : platformLabel(item)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </header>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Metric label="Installs" value={s?.installations} />
          <Metric label="Users with the app" value={s?.users} />
          <Metric label="Active in 7 days" value={s?.active7Days} />
          <Metric label="Active in 30 days" value={s?.active30Days} />
        </section>

        {s && (s.byPlatform.length > 0 || s.byVersion.length > 0) ? (
          <section className="grid gap-3 lg:grid-cols-2">
            <Breakdown
              title="By platform"
              total={s.installations}
              items={s.byPlatform.map((p) => ({
                label: platformLabel(p.platform),
                count: p.count,
              }))}
            />
            <Breakdown
              title="By app version"
              total={s.installations}
              items={s.byVersion.map((v) => ({ label: v.appVersion, count: v.count }))}
            />
          </section>
        ) : null}

        {error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {normalizeErrorMessage(error, 'Could not load app installs.')}
          </p>
        ) : null}

        <section className="overflow-hidden rounded-lg border border-line bg-white shadow-[0_2px_8px_rgba(27,31,27,0.05)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-sm">
              <thead className="bg-surface-muted text-xs uppercase text-muted">
                <tr>
                  <th className="px-4 py-3">Trainer</th>
                  <th className="px-4 py-3">Platform</th>
                  <th className="px-4 py-3">App version</th>
                  <th className="px-4 py-3">Device</th>
                  <th className="px-4 py-3">First seen</th>
                  <th className="px-4 py-3">Last seen</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td className="px-4 py-10 text-center text-muted" colSpan={6}>
                      Loading installs...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td className="px-4 py-10 text-center font-bold text-muted" colSpan={6}>
                      No app installs yet.
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => <InstallRow key={row.id} row={row} />)
                )}
              </tbody>
            </table>
          </div>
          <div className="flex flex-col gap-3 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted">
              {data?.total ?? 0} installs · page {data?.page ?? page} of {data?.totalPages || 1}
              {isFetching ? ' - refreshing' : ''}
            </p>
            <div className="flex gap-2">
              <button
                className="min-h-10 rounded-lg border border-line px-4 font-bold disabled:opacity-50"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                type="button"
              >
                Previous
              </button>
              <button
                className="min-h-10 rounded-lg border border-line px-4 font-bold disabled:opacity-50"
                disabled={page >= (data?.totalPages ?? 1)}
                onClick={() => setPage((current) => current + 1)}
                type="button"
              >
                Next
              </button>
            </div>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}

function InstallRow({ row }: { row: AdminAppInstallationRow }) {
  const name = [row.user.firstName, row.user.lastName].filter(Boolean).join(' ');
  return (
    <tr className="border-t border-line align-top">
      <td className="px-4 py-3">
        <Link className="font-bold hover:underline" href={`/admin/users/${row.user.id}`}>
          {name || row.user.email}
        </Link>
        {name ? <p className="text-xs text-muted">{row.user.email}</p> : null}
        {row.user.status !== 'ACTIVE' ? (
          <p className="text-xs font-bold text-muted">{row.user.status.toLowerCase()}</p>
        ) : null}
      </td>
      <td className="px-4 py-3">
        <span className="inline-flex items-center gap-1.5">
          <Smartphone className="size-4 text-muted" aria-hidden="true" />
          {platformLabel(row.platform)}
        </span>
        {row.osVersion ? <p className="text-xs text-muted">OS {row.osVersion}</p> : null}
      </td>
      <td className="px-4 py-3">
        {row.appVersion ?? '—'}
        {row.buildVersion ? <p className="text-xs text-muted">build {row.buildVersion}</p> : null}
      </td>
      <td className="px-4 py-3">{row.deviceModel ?? '—'}</td>
      <td className="px-4 py-3 text-muted">{formatDate(row.firstSeenAt)}</td>
      <td className="px-4 py-3">{formatDate(row.lastSeenAt)}</td>
    </tr>
  );
}

function Metric({ label, value }: { label: string; value: number | undefined }) {
  return (
    <div className="rounded-lg border border-line bg-white p-4 shadow-[0_2px_8px_rgba(27,31,27,0.05)]">
      <p className="text-xs font-bold uppercase text-muted">{label}</p>
      <p className="mt-1 text-2xl font-black">
        {value === undefined ? '—' : value.toLocaleString()}
      </p>
    </div>
  );
}

function Breakdown({
  title,
  total,
  items,
}: {
  title: string;
  total: number;
  items: { label: string; count: number }[];
}) {
  return (
    <div className="rounded-lg border border-line bg-white p-4 shadow-[0_2px_8px_rgba(27,31,27,0.05)]">
      <p className="text-sm font-black">{title}</p>
      <ul className="mt-3 grid gap-2">
        {items.map((item) => {
          const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
          return (
            <li key={item.label} className="grid gap-1 text-sm">
              <span className="flex justify-between">
                <span>{item.label}</span>
                <span className="text-muted">
                  {item.count.toLocaleString()} · {pct}%
                </span>
              </span>
              <span className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
                <span
                  className="block h-full rounded-full bg-accent"
                  style={{ width: `${pct}%` }}
                />
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function platformLabel(platform: AppInstallPlatform) {
  return platform === 'IOS' ? 'iOS' : 'Android';
}

function formatDate(value: string) {
  return new Date(value).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
