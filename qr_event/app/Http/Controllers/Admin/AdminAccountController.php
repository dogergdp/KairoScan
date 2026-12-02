<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Role;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Services\DemoGuard;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminAccountController extends Controller
{
    public function index(Request $request): Response
    {
        $actor = $request->user();
        abort_unless($actor?->canManageStaffAccounts(), 403, 'You do not have permission to manage staff or admin accounts.');

        $isSuperAdmin = $actor->isSuperAdmin();

        $adminsQuery = User::query()
            ->with(['roles:id,name', 'ownerAdmin:id,first_name,last_name'])
            ->orderBy('last_name')
            ->orderBy('first_name');

        if ($isSuperAdmin) {
            $adminsQuery->whereHas('roles', fn ($q) => $q->whereIn('name', ['admin-payment', 'user-admin', 'scanner', 'super-admin']));
        } else {
            // Regular Admin only sees Staff & Scanners belonging to their own account
            $adminsQuery
                ->where('owner_admin_id', $actor->id)
                ->whereHas('roles', fn ($q) => $q->whereIn('name', ['user-admin', 'scanner']));
        }

        $admins = $adminsQuery->get(['id', 'owner_admin_id', 'first_name', 'last_name', 'email', 'contact_number']);

        return Inertia::render('admin/admin-accounts/index', [
            'admins' => $admins->map(fn (User $u) => $this->serializeAccount($u)),
            'ownerAdminOptions' => $isSuperAdmin ? $this->ownerAdminOptions() : [],
            'allowedRoles' => $isSuperAdmin
                ? ['admin-payment', 'user-admin', 'scanner']
                : ['user-admin', 'scanner'],
        ]);
    }

    public function create(Request $request): Response
    {
        $actor = $request->user();
        abort_unless($actor?->canManageStaffAccounts(), 403, 'You do not have permission to create accounts.');

        $isSuperAdmin = $actor->isSuperAdmin();

        $adminsQuery = User::query()
            ->with(['roles:id,name', 'ownerAdmin:id,first_name,last_name'])
            ->orderBy('last_name')
            ->orderBy('first_name');

        if ($isSuperAdmin) {
            $adminsQuery->whereHas('roles', fn ($q) => $q->whereIn('name', ['admin-payment', 'user-admin', 'scanner']));
        } else {
            $adminsQuery
                ->where('owner_admin_id', $actor->id)
                ->whereHas('roles', fn ($q) => $q->whereIn('name', ['user-admin', 'scanner']));
        }

        $admins = $adminsQuery->get(['id', 'owner_admin_id', 'first_name', 'last_name', 'email', 'contact_number']);

        return Inertia::render('admin/admin-accounts/create', [
            'admins' => $admins->map(fn (User $u) => $this->serializeAccount($u)),
            'ownerAdminOptions' => $isSuperAdmin ? $this->ownerAdminOptions() : [],
            'allowedRoles' => $isSuperAdmin
                ? ['admin-payment', 'user-admin', 'scanner']
                : ['user-admin', 'scanner'],
        ]);
    }

    public function edit(Request $request, User $admin): Response
    {
        $actor = $request->user();
        abort_unless($actor?->canManageStaffAccounts(), 403, 'You do not have permission to edit accounts.');
        $this->authorizeTargetAccount($actor, $admin);

        $admin->load(['roles:id,name', 'ownerAdmin:id,first_name,last_name']);
        $isSuperAdmin = $actor->isSuperAdmin();

        return Inertia::render('admin/admin-accounts/edit', [
            'admin' => [
                'id' => $admin->id,
                'first_name' => $admin->first_name,
                'last_name' => $admin->last_name,
                'email' => $admin->email,
                'contact_number' => $admin->contact_number,
                'role' => $admin->roles->first()?->name ?? 'user-admin',
                'owner_admin_id' => $admin->owner_admin_id,
                'isSuperAdmin' => $admin->isSuperAdmin(),
            ],
            'ownerAdminOptions' => $isSuperAdmin ? $this->ownerAdminOptions() : [],
            'allowedRoles' => $isSuperAdmin
                ? ['admin-payment', 'user-admin', 'scanner']
                : ['user-admin', 'scanner'],
        ]);
    }

    public function update(Request $request, User $admin): RedirectResponse
    {
        $actor = $request->user();
        abort_unless($actor?->canManageStaffAccounts(), 403, 'You do not have permission to edit accounts.');
        $this->authorizeTargetAccount($actor, $admin);
        abort_if($admin->isSuperAdmin(), 403, 'Cannot edit super admin accounts.');
        DemoGuard::abortIfProtectedUser($admin, 'Shared demo accounts cannot be modified in Demo Mode.');

        $isSuperAdmin = $actor->isSuperAdmin();
        $allowedRoles = $isSuperAdmin
            ? ['admin-payment', 'user-admin', 'scanner']
            : ['user-admin', 'scanner'];

        $validated = $request->validate([
            'first_name' => ['required', 'string', 'max:255'],
            'last_name' => ['required', 'string', 'max:255'],
            'contact_number' => ['required', 'string', 'max:255', Rule::unique('users', 'contact_number')->ignore($admin->id)],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($admin->id)],
            'role' => ['required', Rule::in($allowedRoles)],
            'owner_admin_id' => ['nullable', 'integer', 'exists:users,id'],
            'password' => ['nullable', 'string', 'min:8', 'confirmed'],
        ]);

        $ownerAdminId = $this->resolveOwnerAdminId($actor, $validated['role'], $validated['owner_admin_id'] ?? null);

        $admin->update([
            'first_name' => $validated['first_name'],
            'last_name' => $validated['last_name'],
            'contact_number' => $validated['contact_number'],
            'email' => $validated['email'],
            'owner_admin_id' => $ownerAdminId,
        ]);

        if (! empty($validated['password'])) {
            $admin->update(['password' => bcrypt($validated['password'])]);
        }

        $roleModel = Role::query()->firstOrCreate(['name' => $validated['role']]);
        $admin->roles()->sync([$roleModel->id]);

        ActivityLogger::log(
            action: 'update_admin_account',
            description: sprintf('Updated %s %s as %s', $admin->first_name, $admin->last_name, $validated['role']),
            targetType: 'User',
            targetId: $admin->id,
            userId: $actor->id,
            captureIp: true,
        );

        return redirect()->route('admin.admin-accounts.index')->with('success', 'Account updated.');
    }

    public function store(Request $request): RedirectResponse
    {
        $actor = $request->user();
        abort_unless($actor?->canManageStaffAccounts(), 403, 'You do not have permission to create accounts.');

        $isSuperAdmin = $actor->isSuperAdmin();
        $allowedRoles = $isSuperAdmin
            ? ['admin-payment', 'user-admin', 'scanner']
            : ['user-admin', 'scanner'];

        $validated = $request->validate([
            'first_name' => ['required', 'string', 'max:255'],
            'last_name' => ['required', 'string', 'max:255'],
            'contact_number' => ['required', 'string', 'max:255', Rule::unique('users', 'contact_number')],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')],
            'role' => ['required', Rule::in($allowedRoles)],
            'owner_admin_id' => ['nullable', 'integer', 'exists:users,id'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $ownerAdminId = $this->resolveOwnerAdminId($actor, $validated['role'], $validated['owner_admin_id'] ?? null);

        $user = User::query()->create([
            'owner_admin_id' => $ownerAdminId,
            'first_name' => $validated['first_name'],
            'last_name' => $validated['last_name'],
            'contact_number' => $validated['contact_number'],
            'email' => $validated['email'],
            'password' => bcrypt($validated['password']),
        ]);

        $roleModel = Role::query()->firstOrCreate(['name' => $validated['role']]);
        $user->roles()->syncWithoutDetaching([$roleModel->id]);

        ActivityLogger::log(
            action: 'create_admin_account',
            description: sprintf('Created %s %s as %s', $user->first_name, $user->last_name, $validated['role']),
            targetType: 'User',
            targetId: $user->id,
            userId: $actor->id,
            captureIp: true,
        );

        return redirect()->route('admin.admin-accounts.index')->with('success', 'Account created.');
    }

    private function authorizeTargetAccount(User $actor, User $target): void
    {
        if ($actor->isSuperAdmin()) {
            return;
        }

        // Regular Admins can only manage Staff/Scanner accounts belonging to their own account
        $isOwnStaff = (int) $target->owner_admin_id === (int) $actor->id
            && ! $target->canCreateEvents();

        abort_unless($isOwnStaff, 403, 'You can only manage staff and scanner accounts assigned to your account.');
    }

    private function resolveOwnerAdminId(User $actor, string $role, ?int $requestedOwnerId): ?int
    {
        // Admin accounts own their own events and are not nested under another admin
        if ($role === 'admin-payment') {
            return null;
        }

        // Regular Admin always assigns Staff/Scanner to themselves
        if (! $actor->isSuperAdmin()) {
            return $actor->id;
        }

        // Super Admin can assign Staff/Scanner to any Admin (or default to themselves)
        if ($requestedOwnerId) {
            $owner = User::query()->find($requestedOwnerId);
            if ($owner && $owner->canCreateEvents()) {
                return $owner->id;
            }
        }

        return $actor->id;
    }

    /**
     * @return array<int, array{id: int, name: string, role: string}>
     */
    private function ownerAdminOptions(): array
    {
        return User::query()
            ->with('roles:id,name')
            ->whereHas('roles', fn ($q) => $q->whereIn('name', ['super-admin', 'admin-payment', 'admin']))
            ->orderBy('last_name')
            ->orderBy('first_name')
            ->get(['id', 'first_name', 'last_name'])
            ->map(fn (User $u) => [
                'id' => $u->id,
                'name' => trim("{$u->first_name} {$u->last_name}"),
                'role' => $u->roles->first()?->name ?? 'admin-payment',
            ])
            ->values()
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    private function serializeAccount(User $u): array
    {
        return [
            'id' => $u->id,
            'name' => trim("{$u->first_name} {$u->last_name}"),
            'first_name' => $u->first_name,
            'last_name' => $u->last_name,
            'email' => $u->email,
            'contact_number' => $u->contact_number,
            'role' => $u->roles->first()?->name ?? 'n/a',
            'owner_admin_id' => $u->owner_admin_id,
            'owner_admin_name' => $u->ownerAdmin
                ? trim("{$u->ownerAdmin->first_name} {$u->ownerAdmin->last_name}")
                : null,
            'isSuperAdmin' => $u->isSuperAdmin(),
        ];
    }
}
