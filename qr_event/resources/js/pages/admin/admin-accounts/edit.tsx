import { useForm, usePage } from '@inertiajs/react';
import React from 'react';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

interface Admin {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  contact_number: string;
  role: string;
  isSuperAdmin: boolean;
}

export default function EditAdminAccount() {
  const { data, setData, put, processing, errors } = useForm({
    first_name: '',
    last_name: '',
    contact_number: '',
    email: '',
    role: 'user-admin',
    password: '',
    password_confirmation: '',
  });

  const { admin } = usePage().props as any;

  // Initialize form with admin data
  React.useEffect(() => {
    if (admin) {
      setData({
        first_name: admin.first_name,
        last_name: admin.last_name,
        contact_number: admin.contact_number,
        email: admin.email,
        role: admin.role,
        password: '',
        password_confirmation: '',
      });
    }
  }, [admin]);

  const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Admin Accounts', href: '/admin/admin-accounts' },
    { title: 'Edit', href: '#' },
  ];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    put(`/admin/admin-accounts/${admin.id}`);
  };

  return (
    <AppLayout breadcrumbs={breadcrumbs}>
      <div className="flex h-full flex-col gap-4 rounded-xl border border-sidebar-border/70 bg-background p-6">
        <h1 className="text-xl font-semibold text-foreground">Edit Admin Account</h1>
        <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1">
            <label className="text-sm font-medium text-foreground">First Name</label>
            <input
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={data.first_name}
              onChange={(e) => setData('first_name', e.target.value)}
              required
            />
            {errors.first_name && <p className="text-xs text-red-500">{errors.first_name}</p>}
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium text-foreground">Last Name</label>
            <input
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={data.last_name}
              onChange={(e) => setData('last_name', e.target.value)}
              required
            />
            {errors.last_name && <p className="text-xs text-red-500">{errors.last_name}</p>}
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium text-foreground">Contact Number</label>
            <input
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={data.contact_number}
              onChange={(e) => setData('contact_number', e.target.value)}
              required
            />
            {errors.contact_number && <p className="text-xs text-red-500">{errors.contact_number}</p>}
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium text-foreground">Email</label>
            <input
              type="email"
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={data.email}
              onChange={(e) => setData('email', e.target.value)}
              required
            />
            {errors.email && <p className="text-xs text-red-500">{errors.email}</p>}
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium text-foreground">Role</label>
            <select
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={data.role}
              onChange={(e) => setData('role', e.target.value)}
            >
              <option value="user-admin">User Admin</option>
              <option value="admin-payment">Payment Admin</option>
              <option value="scanner">QR Scanner (Check-In Only)</option>
            </select>
            {errors.role && <p className="text-xs text-red-500">{errors.role}</p>}
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium text-foreground">Password (optional)</label>
            <input
              type="password"
              minLength={8}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={data.password}
              onChange={(e) => setData('password', e.target.value)}
              placeholder="Leave blank to keep current password (min 8 chars)"
            />
            {errors.password && <p className="text-xs text-red-500">{errors.password}</p>}
            <p className="text-[11px] text-muted-foreground">Leave blank to keep the current password.</p>
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium text-foreground">Confirm Password</label>
            <input
              type="password"
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={data.password_confirmation}
              onChange={(e) => setData('password_confirmation', e.target.value)}
              placeholder="Match password if set"
            />
          </div>

          <div className="md:col-span-2 flex justify-end gap-2">
            <a
              href="/admin/admin-accounts"
              className="rounded-full border border-input bg-background px-5 py-2 text-sm font-medium text-foreground hover:bg-sidebar-border/20"
            >
              Cancel
            </a>
            <button
              type="submit"
              disabled={processing}
              className="rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              {processing ? 'Updating…' : 'Update Admin'}
            </button>
          </div>
        </form>
      </div>
    </AppLayout>
  );
}
