<?php

namespace App\Models;

use App\Services\TicketService;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Attendee extends Model
{
    protected $fillable = [
        'user_id',
        'event_id',
        'ticket_code',
        'pass_token',
        'ticket_expires_at',
        'first_name',
        'last_name',
        'contact_number',
        'email',
        'birthdate',
        'age',
        'gender',
        'group_name',
        'remarks',
        'data_privacy_consent',
        'is_attended',
        'is_paid',
        'is_walk_in',
        'assigned_values',
        'amount_paid',
        'attended_time',
        'payment_type',
        'payment_remarks',
    ];

    protected $casts = [
        'ticket_expires_at' => 'datetime',
        'birthdate' => 'date',
        'age' => 'integer',
        'data_privacy_consent' => 'boolean',
        'is_attended' => 'boolean',
        'is_paid' => 'boolean',
        'is_walk_in' => 'boolean',
        'assigned_values' => 'array',
        'amount_paid' => 'decimal:2',
        'attended_time' => 'datetime',
        'payment_type' => 'string',
        'payment_remarks' => 'string',
    ];

    protected static function booted(): void
    {
        static::creating(function (Attendee $attendee): void {
            if (empty($attendee->ticket_code)) {
                $attendee->ticket_code = TicketService::generateTicketCode();
            }

            if (empty($attendee->pass_token)) {
                $attendee->pass_token = TicketService::generatePassToken();
            }

            if (empty($attendee->ticket_expires_at) && $attendee->event_id) {
                $event = $attendee->relationLoaded('event')
                    ? $attendee->event
                    : Event::query()->find($attendee->event_id);

                if ($event) {
                    $attendee->ticket_expires_at = TicketService::defaultExpirationForEvent($event);
                }
            }
        });
    }

    public function ensurePassToken(): string
    {
        if (! empty($this->pass_token)) {
            return (string) $this->pass_token;
        }

        $token = TicketService::generatePassToken();
        $this->forceFill(['pass_token' => $token])->save();

        return $token;
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function isTicketExpired(): bool
    {
        if (! $this->relationLoaded('event') && $this->event_id) {
            $this->load('event');
        }

        return (bool) ($this->event?->is_finished ?? false);
    }

    public function getGuestFirstNameAttribute(): string
    {
        return (string) ($this->attributes['first_name'] ?? $this->user?->first_name ?? '');
    }

    public function getGuestLastNameAttribute(): string
    {
        return (string) ($this->attributes['last_name'] ?? $this->user?->last_name ?? '');
    }

    public function getGuestFullNameAttribute(): string
    {
        return trim($this->guest_first_name.' '.$this->guest_last_name);
    }

    public function getGuestContactNumberAttribute(): string
    {
        return (string) ($this->attributes['contact_number'] ?? $this->user?->contact_number ?? '');
    }

    public function getGuestBirthdateAttribute(): ?Carbon
    {
        if (! empty($this->attributes['birthdate'])) {
            return Carbon::parse($this->attributes['birthdate']);
        }

        return $this->user?->birthdate;
    }

    public function getGuestGenderAttribute(): ?string
    {
        return $this->attributes['gender'] ?? $this->user?->gender ?? null;
    }

    public function getResolvedAgeAttribute(): ?int
    {
        if (isset($this->attributes['age']) && $this->attributes['age'] !== null) {
            return (int) $this->attributes['age'];
        }

        $birthdate = $this->guest_birthdate;

        return $birthdate ? (int) $birthdate->age : null;
    }
}
