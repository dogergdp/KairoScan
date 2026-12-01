<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;

/**
 * @property int $id
 * @property string $name
 * @property string $date
 * @property string|null $start_time
 * @property string|null $end_time
 * @property string $description
 * @property string $location
 * @property string|null $banner_image
 * @property-read string $banner_url
 * @property bool $is_finished
 * @property bool $is_ongoing
 * @property bool $login_requires_birthdate
 * @property string $checkin_mode
 * @property bool $is_paid
 * @property bool $allow_self_registration
 */
class Event extends Model
{
    public const DEFAULT_BANNER_URL = '/images/default-event.svg';

    public const CHECKIN_MODE_QR_TICKET = 'qr_ticket';

    public const CHECKIN_MODE_CODE_ENTRY = 'code_checkin';

    public const CHECKIN_MODE_MANUAL_ONLY = 'manual_only';

    /**
     * @return list<string>
     */
    public static function checkinModes(): array
    {
        return [
            self::CHECKIN_MODE_QR_TICKET,
            self::CHECKIN_MODE_CODE_ENTRY,
            self::CHECKIN_MODE_MANUAL_ONLY,
        ];
    }

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'date',
        'start_time',
        'end_time',
        'description',
        'location',
        'banner_image',
        'is_finished',
        'is_ongoing',
        'login_requires_birthdate',
        'checkin_mode',
        'is_paid',
        'allow_self_registration',
        'ministry_id',
        'created_by',
    ];

    protected $casts = [
        'is_finished' => 'boolean',
        'is_ongoing' => 'boolean',
        'login_requires_birthdate' => 'boolean',
        'is_paid' => 'boolean',
        'allow_self_registration' => 'boolean',
    ];

    protected $appends = [
        'banner_url',
    ];

    public static function bannerDisk(): string
    {
        return (string) config('filesystems.event_banners_disk', 'public');
    }

    public function getBannerUrlAttribute(): string
    {
        $image = $this->banner_image;

        if (! $image) {
            return self::DEFAULT_BANNER_URL;
        }

        if (str_starts_with($image, 'http://') || str_starts_with($image, 'https://') || str_starts_with($image, '/')) {
            return $image;
        }

        $disk = self::bannerDisk();

        if ($disk === 'public') {
            return '/storage/'.ltrim($image, '/');
        }

        return Storage::disk($disk)->url($image);
    }

    /**
     * Admin account that owns this event.
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * Scope events to only those accessible by the given staff/admin user.
     */
    public function scopeAccessibleBy(Builder $query, ?User $user): Builder
    {
        if (! $user) {
            return $query->whereRaw('1 = 0');
        }

        if ($user->isSuperAdmin()) {
            return $query;
        }

        if ($user->canCreateEvents()) {
            return $query->where('events.created_by', $user->id);
        }

        if ($user->owner_admin_id !== null) {
            return $query->where('events.created_by', $user->owner_admin_id);
        }

        return $query->whereNull('events.created_by');
    }

    /**
     * Ministry / Department associated with this event.
     */
    public function ministry(): BelongsTo
    {
        return $this->belongsTo(Ministry::class);
    }

    /**
     * Legacy pivot relation (no longer used for guest tickets).
     */
    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class)->withTimestamps();
    }

    /**
     * Temporary event tickets / attendees for this event.
     */
    public function attendees(): HasMany
    {
        return $this->hasMany(Attendee::class);
    }

    /**
     * QR codes for this event.
     */
    public function qrCodes(): HasMany
    {
        return $this->hasMany(QrCode::class);
    }
}
