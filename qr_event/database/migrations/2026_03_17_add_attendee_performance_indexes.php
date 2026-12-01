<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('attendees', function (Blueprint $table) {
            // Single column indexes for common filters
            $table->index('event_id');
            $table->index('user_id');
            $table->index('is_attended');
            $table->index('is_paid');
            $table->index('is_first_time');
            $table->index('is_walk_in');

            // Composite indexes for common filter combinations
            // These significantly speed up queries filtering by event + status
            $table->index(['event_id', 'is_attended']);
            $table->index(['event_id', 'is_paid']);
            $table->index(['event_id', 'is_first_time']);
            $table->index(['event_id', 'is_walk_in']);
        });

        Schema::table('users', function (Blueprint $table) {
            // Search indexes
            $table->index('first_name');
            $table->index('last_name');
            $table->index('contact_number');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('attendees', function (Blueprint $table) {
            $table->dropIndex(['event_id']);
            $table->dropIndex(['user_id']);
            $table->dropIndex(['is_attended']);
            $table->dropIndex(['is_paid']);
            $table->dropIndex(['is_first_time']);
            $table->dropIndex(['is_walk_in']);
            $table->dropIndex(['event_id', 'is_attended']);
            $table->dropIndex(['event_id', 'is_paid']);
            $table->dropIndex(['event_id', 'is_first_time']);
            $table->dropIndex(['event_id', 'is_walk_in']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['first_name']);
            $table->dropIndex(['last_name']);
            $table->dropIndex(['contact_number']);
        });
    }
};
