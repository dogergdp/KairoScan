import { useForm, usePage } from '@inertiajs/react';
import { Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableContainer,
  DataTableEmpty,
  DataTableHead,
  DataTableHeader,
  DataTableRow,
} from '@/components/ui/data-table';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

interface Admin {
  id: number;
  name: string;
  first_name?: string;
  last_name?: string;
  email: string;
  contact_number: string;
  role: string;
  owner_admin_id?: number | null;
  owner_admin_name?: string | null;
  isSuperAdmin: boolean;
}

interface OwnerAdminOption {
  id: number;
  name: string;
  role: string;
}

const ROLE_LABELS: Record<string, string> = {
  'super-admin': 'Super Admin',
  'admin-payment': 'Admin',
  'user-admin': 'Staff (User Admin)',
  scanner: 'QR Scanner',
};

const ROLE_OPTIONS: Record<string, string> = {
  'admin-payment': 'Admin (Creates & Manages Own Events)',
  'user-admin': 'Staff (User Admin — Check-In & Attendees)',
  scanner: 'QR Scanner (Check-In Only)',
};

export default function AdminAccountsIndex() {
  const {
    admins = [],
    ownerAdminOptions = [],
    allowedRoles = ['user-admin', 'scanner'],
    userCapabilities,
  } = (usePage().props as {
    admins?: Admin[];
    ownerAdminOptions?: OwnerAdminOption[];
    allowedRoles?: string[];
    userCapabilities?: { isSuperAdmin?: boolean };
  }) ?? {};

  const isSuperAdmin = Boolean(userCapabilities?.isSuperAdmin);
  const pageTitle = isSuperAdmin ? 'Admin Accounts' : 'My Staff';
  const defaultRole = allowedRoles.includes('user-admin') ? 'user-admin' : allowedRoles[0] ?? 'scanner';

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedAdmin, setSelectedAdmin] = useState<Admin | null>(null);

  const { data, setData, post, processing, errors, reset } = useForm({
    first_name: '',
    last_name: '',
    contact_number: '',
    email: '',
    role: defaultRole,
    owner_admin_id: ownerAdminOptions[0] ? String(ownerAdminOptions[0].id) : '',
    password: '',
    password_confirmation: '',
  });

  const {
    data: editData,
    setData: setEditData,
    put: updateAdmin,
    processing: updatingAdmin,
    errors: editErrors,
    reset: resetEdit,
  } = useForm({
    first_name: '',
    last_name: '',
    contact_number: '',
    email: '',
    role: defaultRole,
    owner_admin_id: '',
    password: '',
    password_confirmation: '',
  });

  const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: pageTitle, href: '/admin/admin-accounts' },
  ];

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    post('/admin/admin-accounts', {
      onSuccess: () => {
        setIsCreateModalOpen(false);
        reset();
      },
    });
  };

  const handleEditClick = (admin: Admin) => {
    setSelectedAdmin(admin);
    setEditData({
      first_name: admin.first_name ?? (admin.name.split(' ')[0] || ''),
      last_name: admin.last_name ?? (admin.name.split(' ').slice(1).join(' ') || ''),
      contact_number: admin.contact_number,
      email: admin.email,
      role: admin.role,
      owner_admin_id: admin.owner_admin_id ? String(admin.owner_admin_id) : '',
      password: '',
      password_confirmation: '',
    });
    setIsEditModalOpen(true);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedAdmin) {
      updateAdmin(`/admin/admin-accounts/${selectedAdmin.id}`, {
        onSuccess: () => {
          setIsEditModalOpen(false);
          resetEdit();
          setSelectedAdmin(null);
        },
      });
    }
  };

  const closeCreateModal = () => {
    setIsCreateModalOpen(false);
    reset();
  };

  const closeEditModal = () => {
    setIsEditModalOpen(false);
    resetEdit();
    setSelectedAdmin(null);
  };

  const needsOwnerAssignment = (role: string) =>
    isSuperAdmin && (role === 'user-admin' || role === 'scanner') && ownerAdminOptions.length > 0;

  return (
    <AppLayout breadcrumbs={breadcrumbs}>
      <div className="flex h-full flex-1 flex-col gap-4 overflow-x-auto rounded-xl p-4">
        <div className="rounded-2xl bg-muted/40 p-4 dark:bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-foreground">{pageTitle}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {isSuperAdmin
                  ? 'Manage Admin accounts and assign Staff or QR Scanners to each Admin.'
                  : 'Create and manage Staff and QR Scanner accounts for your own events.'}
              </p>
            </div>
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Plus className="h-4 w-4" />
              {isSuperAdmin ? 'Create Account' : 'Add Staff'}
            </button>
          </div>
        </div>

        <DataTableContainer>
          <DataTable>
            <DataTableHeader>
              <tr>
                <DataTableHead>ID</DataTableHead>
                <DataTableHead>Name</DataTableHead>
                <DataTableHead>Email</DataTableHead>
                <DataTableHead>Contact Number</DataTableHead>
                <DataTableHead>Role</DataTableHead>
                {isSuperAdmin && <DataTableHead>Assigned Admin</DataTableHead>}
                <DataTableHead className="text-right">Actions</DataTableHead>
              </tr>
            </DataTableHeader>
            <DataTableBody>
              {admins.map((admin: Admin) => (
                <DataTableRow key={admin.id}>
                  <DataTableCell className="font-medium text-foreground">
                    {admin.id}
                  </DataTableCell>
                  <DataTableCell className="font-medium text-foreground">
                    {admin.name}
                  </DataTableCell>
                  <DataTableCell className="text-muted-foreground">
                    {admin.email ?? '—'}
                  </DataTableCell>
                  <DataTableCell className="text-muted-foreground">
                    {admin.contact_number}
                  </DataTableCell>
                  <DataTableCell>
                    <span className="inline-flex rounded-full bg-background px-2.5 py-0.5 text-xs font-medium text-foreground dark:bg-muted/60">
                      {ROLE_LABELS[admin.role] ?? admin.role?.replace('-', ' ')}
                    </span>
                  </DataTableCell>
                  {isSuperAdmin && (
                    <DataTableCell className="text-muted-foreground">
                      {admin.role === 'super-admin'
                        ? 'All Events'
                        : admin.role === 'admin-payment'
                          ? 'Own Events'
                          : admin.owner_admin_name ?? 'Unassigned'}
                    </DataTableCell>
                  )}
                  <DataTableCell className="text-right">
                    <div className="flex justify-end opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100">
                      {!admin.isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => handleEditClick(admin)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
                          title="Edit account"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </DataTableCell>
                </DataTableRow>
              ))}
            </DataTableBody>
          </DataTable>
          {(!admins || admins.length === 0) && (
            <DataTableEmpty>
              {isSuperAdmin ? 'No admin accounts yet.' : 'No staff or scanner accounts assigned to your account yet.'}
            </DataTableEmpty>
          )}
        </DataTableContainer>
      </div>

      {/* Create Modal */}
      {isCreateModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => !processing && closeCreateModal()}
        >
          <div
            className="max-h-[90vh] w-full max-w-md overflow-auto rounded-3xl bg-card p-6 text-card-foreground shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-foreground">
                {isSuperAdmin ? 'Create Account' : 'Add Staff Account'}
              </h2>
              <button
                type="button"
                onClick={closeCreateModal}
                disabled={processing}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors hover:text-foreground"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4 pt-2">
              <div className="grid gap-4 md:grid-cols-2">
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

                <div className="space-y-1 md:col-span-2">
                  <label className="text-sm font-medium text-foreground">Role</label>
                  <select
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={data.role}
                    onChange={(e) => setData('role', e.target.value)}
                  >
                    {allowedRoles.map((role) => (
                      <option key={role} value={role}>
                        {ROLE_OPTIONS[role] ?? role}
                      </option>
                    ))}
                  </select>
                  {errors.role && <p className="text-xs text-red-500">{errors.role}</p>}
                </div>

                {needsOwnerAssignment(data.role) && (
                  <div className="space-y-1 md:col-span-2">
                    <label className="text-sm font-medium text-foreground">Assigned Admin</label>
                    <select
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={data.owner_admin_id}
                      onChange={(e) => setData('owner_admin_id', e.target.value)}
                    >
                      {ownerAdminOptions.map((owner) => (
                        <option key={owner.id} value={String(owner.id)}>
                          {owner.name} ({ROLE_LABELS[owner.role] ?? owner.role})
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-muted-foreground">
                      This staff/scanner account will only see and scan events owned by the selected Admin.
                    </p>
                  </div>
                )}

                <div className="space-y-1 md:col-span-2">
                  <label className="text-sm font-medium text-foreground">Password</label>
                  <input
                    type="password"
                    minLength={8}
                    required
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={data.password}
                    onChange={(e) => setData('password', e.target.value)}
                    placeholder="Minimum 8 characters"
                  />
                  {errors.password && <p className="text-xs text-red-500">{errors.password}</p>}
                  <p className="text-[11px] text-muted-foreground">
                    Use a strong password of at least 8 characters.
                  </p>
                </div>

                <div className="space-y-1 md:col-span-2">
                  <label className="text-sm font-medium text-foreground">Confirm Password</label>
                  <input
                    type="password"
                    minLength={8}
                    required
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={data.password_confirmation}
                    onChange={(e) => setData('password_confirmation', e.target.value)}
                    placeholder="Re-enter password"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-sidebar-border/70 pt-4">
                <button
                  type="button"
                  onClick={closeCreateModal}
                  disabled={processing}
                  className="rounded-full border border-sidebar-border/70 px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-sidebar/50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={processing}
                  className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
                >
                  {processing ? 'Creating…' : isSuperAdmin ? 'Create Account' : 'Add Staff'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {isEditModalOpen && selectedAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => !updatingAdmin && closeEditModal()}
        >
          <div
            className="max-h-[90vh] w-full max-w-md overflow-auto rounded-3xl bg-card p-6 text-card-foreground shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-foreground">Edit Account</h2>
              <button
                type="button"
                onClick={closeEditModal}
                disabled={updatingAdmin}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors hover:text-foreground"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4 pt-2">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-sm font-medium text-foreground">First Name</label>
                  <input
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={editData.first_name}
                    onChange={(e) => setEditData('first_name', e.target.value)}
                    required
                  />
                  {editErrors.first_name && <p className="text-xs text-red-500">{editErrors.first_name}</p>}
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-medium text-foreground">Last Name</label>
                  <input
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={editData.last_name}
                    onChange={(e) => setEditData('last_name', e.target.value)}
                    required
                  />
                  {editErrors.last_name && <p className="text-xs text-red-500">{editErrors.last_name}</p>}
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-medium text-foreground">Contact Number</label>
                  <input
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={editData.contact_number}
                    onChange={(e) => setEditData('contact_number', e.target.value)}
                    required
                  />
                  {editErrors.contact_number && <p className="text-xs text-red-500">{editErrors.contact_number}</p>}
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-medium text-foreground">Email</label>
                  <input
                    type="email"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={editData.email}
                    onChange={(e) => setEditData('email', e.target.value)}
                    required
                  />
                  {editErrors.email && <p className="text-xs text-red-500">{editErrors.email}</p>}
                </div>

                <div className="space-y-1 md:col-span-2">
                  <label className="text-sm font-medium text-foreground">Role</label>
                  <select
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={editData.role}
                    onChange={(e) => setEditData('role', e.target.value)}
                  >
                    {allowedRoles.map((role) => (
                      <option key={role} value={role}>
                        {ROLE_OPTIONS[role] ?? role}
                      </option>
                    ))}
                  </select>
                  {editErrors.role && <p className="text-xs text-red-500">{editErrors.role}</p>}
                </div>

                {needsOwnerAssignment(editData.role) && (
                  <div className="space-y-1 md:col-span-2">
                    <label className="text-sm font-medium text-foreground">Assigned Admin</label>
                    <select
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={editData.owner_admin_id}
                      onChange={(e) => setEditData('owner_admin_id', e.target.value)}
                    >
                      {ownerAdminOptions.map((owner) => (
                        <option key={owner.id} value={String(owner.id)}>
                          {owner.name} ({ROLE_LABELS[owner.role] ?? owner.role})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="space-y-1 md:col-span-2">
                  <label className="text-sm font-medium text-foreground">Password (optional)</label>
                  <input
                    type="password"
                    minLength={8}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={editData.password}
                    onChange={(e) => setEditData('password', e.target.value)}
                    placeholder="Leave blank to keep current password (min 8 chars)"
                  />
                  {editErrors.password && <p className="text-xs text-red-500">{editErrors.password}</p>}
                  <p className="text-[11px] text-muted-foreground">Leave blank to keep the current password.</p>
                </div>

                <div className="space-y-1 md:col-span-2">
                  <label className="text-sm font-medium text-foreground">Confirm Password</label>
                  <input
                    type="password"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={editData.password_confirmation}
                    onChange={(e) => setEditData('password_confirmation', e.target.value)}
                    placeholder="Match password if set"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-sidebar-border/70 pt-4">
                <button
                  type="button"
                  onClick={closeEditModal}
                  disabled={updatingAdmin}
                  className="rounded-full border border-sidebar-border/70 px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-sidebar/50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingAdmin}
                  className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
                >
                  {updatingAdmin ? 'Updating…' : 'Update Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
