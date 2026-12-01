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
        if (! Schema::hasColumn('events', 'created_by')) {
            Schema::table('events', function (Blueprint $table) {
                $table->foreignId('created_by')
                    ->nullable()
                    ->after('ministry_id')
                    ->constrained('users')
                    ->nullOnDelete();
                $table->index('created_by');
            });
        }

        if (! Schema::hasColumn('users', 'owner_admin_id')) {
            Schema::table('users', function (Blueprint $table) {
                $table->foreignId('owner_admin_id')
                    ->nullable()
                    ->after('id')
                    ->constrained('users')
                    ->nullOnDelete();
                $table->index('owner_admin_id');
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasColumn('events', 'created_by')) {
            Schema::table('events', function (Blueprint $table) {
                $table->dropConstrainedForeignId('created_by');
            });
        }

        if (Schema::hasColumn('users', 'owner_admin_id')) {
            Schema::table('users', function (Blueprint $table) {
                $table->dropConstrainedForeignId('owner_admin_id');
            });
        }
    }
};
