<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Fortify\TwoFactorAuthenticatable;
use Spatie\LaravelPasskeys\Models\Concerns\HasPasskeys;
use Spatie\LaravelPasskeys\Models\Concerns\InteractsWithPasskeys;

class User extends Authenticatable implements HasPasskeys
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasFactory, InteractsWithPasskeys, Notifiable, TwoFactorAuthenticatable;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'owner_admin_id',
        'first_name',
        'last_name',
        'password',
        'contact_number',
        'email',
        'birthdate',
        'gender',
        'marital_status',
        'has_dg_leader',
        'dg_leader_name',
        'want_to_join_dg',
        'remarks',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'two_factor_secret',
        'two_factor_recovery_codes',
        'remember_token',
    ];

    /**
     * The attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'birthdate' => 'date',
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
        ];
    }

    /**
     * Check if the user is an admin.
     */
    public function getIsAdminAttribute(): bool
    {
        return $this->isAdmin();
    }

    protected $appends = ['is_admin', 'age'];

    /**
     * Get user's age calculated from birthdate.
     */
    public function getAgeAttribute(): ?int
    {
        return $this->birthdate ? $this->birthdate->diffInYears(now()) : null;
    }

    /**
     * The owning Admin account for scoped staff (user-admin / scanner).
     */
    public function ownerAdmin(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_admin_id');
    }

    /**
     * Staff accounts (user-admin / scanner) belonging to this Admin.
     */
    public function staffMembers(): HasMany
    {
        return $this->hasMany(User::class, 'owner_admin_id');
    }

    /**
     * Events created and owned by this Admin.
     */
    public function ownedEvents(): HasMany
    {
        return $this->hasMany(Event::class, 'created_by');
    }

    /**
     * Events the user has joined.
     */
    public function events(): BelongsToMany
    {
        return $this->belongsToMany(Event::class)->withTimestamps();
    }

    /**
     * Attendance records for events.
     */
    public function attendances(): HasMany
    {
        return $this->hasMany(Attendee::class);
    }

    /**
     * Activity logs created by the user.
     */
    public function activityLogs(): HasMany
    {
        return $this->hasMany(ActivityLog::class);
    }

    /**
     * Roles assigned to the user.
     */
    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(Role::class)->withTimestamps();
    }

    /**
     * Check if the user has a role.
     */
    public function hasRole(string $roleName): bool
    {
        return $this->roles()->where('name', $roleName)->exists();
    }

    /**
     * Check if user is any type of admin (includes all admin roles).
     * This includes: super-admin, admin-payment, user-admin, scanner, and legacy admin role.
     */
    public function isAdmin(): bool
    {
        return $this->hasRole('admin')
            || $this->hasRole('super-admin')
            || $this->hasRole('admin-payment')
            || $this->hasRole('user-admin')
            || $this->hasRole('scanner');
    }

    /**
     * Check if user is a scanner-only account (restricted strictly to the QR Scanner screen).
     */
    public function isScannerOnly(): bool
    {
        return $this->hasRole('scanner')
            && ! $this->isSuperAdmin()
            && ! $this->hasRole('admin-payment')
            && ! $this->hasRole('user-admin')
            && ! $this->hasRole('admin');
    }

    /**
     * Check if user is a super admin.
     */
    public function isSuperAdmin(): bool
    {
        return $this->hasRole('super-admin');
    }

    /**
     * Check if user can manage payments.
     */
    public function canManagePayments(): bool
    {
        return $this->isSuperAdmin() || $this->hasRole('admin-payment');
    }

    /**
     * Check if user can allow check-in for an unpaid guest on a paid event (super-admin or admin only).
     */
    public function canOverrideUnpaidCheckIn(): bool
    {
        return $this->isSuperAdmin() || $this->hasRole('admin-payment') || $this->hasRole('admin');
    }

    /**
     * Check if user can mark attendance.
     */
    public function canMarkAttendance(): bool
    {
        return $this->isSuperAdmin()
            || $this->hasRole('admin-payment')
            || $this->hasRole('user-admin')
            || $this->hasRole('scanner');
    }

    /**
     * Check if user can delete attendees and perform full attendee management.
     */
    public function canManageAttendees(): bool
    {
        return $this->isSuperAdmin() || $this->hasRole('admin-payment') || $this->hasRole('user-admin');
    }

    /**
     * Only Super Admin and Admin (admin-payment / legacy admin) can create events.
     * Staff (user-admin) and QR Scanner accounts cannot create events.
     */
    public function canCreateEvents(): bool
    {
        return $this->isSuperAdmin() || $this->hasRole('admin-payment') || $this->hasRole('admin');
    }

    /**
     * Super Admin can manage all accounts; regular Admins can manage their own Staff/Scanner team.
     */
    public function canManageStaffAccounts(): bool
    {
        return $this->canCreateEvents();
    }

    /**
     * Determine whether this user is allowed to view/manage a specific event.
     * - Super Admin oversees all events across every admin.
     * - Regular Admin only sees/manages events they created.
     * - Staff (user-admin) and Scanner accounts only access events owned by their assigned Admin.
     */
    public function canAccessEvent(?Event $event): bool
    {
        if (! $event) {
            return false;
        }

        if ($this->isSuperAdmin()) {
            return true;
        }

        if ($this->canCreateEvents()) {
            return $event->created_by !== null && (int) $event->created_by === (int) $this->id;
        }

        if ($this->owner_admin_id !== null) {
            return $event->created_by !== null && (int) $event->created_by === (int) $this->owner_admin_id;
        }

        return $event->created_by === null;
    }

    /**
     * Future: event organizer role.
     */
    public function canHostEvents(): bool
    {
        return $this->hasRole('admin') || $this->hasRole('event-organizer');
    }

    public function getPassKeyName(): string
    {
        return (string) ($this->email ?: $this->contact_number ?: "admin-{$this->id}");
    }

    public function getPassKeyId(): string
    {
        return (string) $this->getKey();
    }

    public function getPassKeyDisplayName(): string
    {
        $fullName = trim("{$this->first_name} {$this->last_name}");

        return $fullName !== '' ? $fullName : $this->getPassKeyName();
    }
}
