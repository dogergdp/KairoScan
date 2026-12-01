<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Redesign attendees into temporary per-event tickets without requiring persistent user accounts,
     * and add admin-selectable check-in mode on events.
     */
    public function up(): void
    {
        if (! Schema::hasColumn('events', 'checkin_mode')) {
            Schema::table('events', function (Blueprint $table) {
                $table->string('checkin_mode', 32)->default('qr_ticket')->after('login_requires_birthdate');
            });
        }

        Schema::table('attendees', function (Blueprint $table) {
            // Allow tickets without a persistent user account
            try {
                $table->dropUnique(['user_id', 'event_id']);
            } catch (\Throwable) {
                // Index may already be dropped or named differently
            }

            $table->unsignedBigInteger('user_id')->nullable()->change();

            if (! Schema::hasColumn('attendees', 'ticket_code')) {
                $table->string('ticket_code', 24)->nullable()->unique()->after('event_id');
            }
            if (! Schema::hasColumn('attendees', 'ticket_expires_at')) {
                $table->timestamp('ticket_expires_at')->nullable()->after('ticket_code');
            }
            if (! Schema::hasColumn('attendees', 'first_name')) {
                $table->string('first_name')->nullable()->after('ticket_expires_at');
            }
            if (! Schema::hasColumn('attendees', 'last_name')) {
                $table->string('last_name')->nullable()->after('first_name');
            }
            if (! Schema::hasColumn('attendees', 'contact_number')) {
                $table->string('contact_number', 32)->nullable()->after('last_name');
            }
            if (! Schema::hasColumn('attendees', 'email')) {
                $table->string('email')->nullable()->after('contact_number');
            }
            if (! Schema::hasColumn('attendees', 'birthdate')) {
                $table->date('birthdate')->nullable()->after('email');
            }
            if (! Schema::hasColumn('attendees', 'age')) {
                $table->unsignedSmallInteger('age')->nullable()->after('birthdate');
            }
            if (! Schema::hasColumn('attendees', 'gender')) {
                $table->string('gender', 20)->nullable()->after('age');
            }
            if (! Schema::hasColumn('attendees', 'group_name')) {
                $table->string('group_name')->nullable()->after('gender');
            }
            if (! Schema::hasColumn('attendees', 'remarks')) {
                $table->text('remarks')->nullable()->after('group_name');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasColumn('events', 'checkin_mode')) {
            Schema::table('events', function (Blueprint $table) {
                $table->dropColumn('checkin_mode');
            });
        }

        Schema::table('attendees', function (Blueprint $table) {
            $columns = [
                'ticket_code',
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
            ];

            $existing = array_filter($columns, fn (string $col) => Schema::hasColumn('attendees', $col));
            if ($existing !== []) {
                $table->dropColumn($existing);
            }
        });
    }
};
