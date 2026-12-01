<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('activity_logs', function (Blueprint $table) {
            if (! Schema::hasColumn('activity_logs', 'event_id')) {
                $table->foreignId('event_id')
                    ->nullable()
                    ->after('user_id')
                    ->constrained('events')
                    ->nullOnDelete();
            }

            if (! Schema::hasColumn('activity_logs', 'ip_address')) {
                $table->string('ip_address', 45)->nullable()->after('description');
            }

            if (! Schema::hasColumn('activity_logs', 'metadata')) {
                $table->json('metadata')->nullable()->after('ip_address');
            }

            $table->index('created_at', 'activity_logs_created_at_index');
            $table->index(['event_id', 'created_at'], 'activity_logs_event_created_index');
        });
    }

    public function down(): void
    {
        Schema::table('activity_logs', function (Blueprint $table) {
            $table->dropIndex('activity_logs_created_at_index');
            $table->dropIndex('activity_logs_event_created_index');

            if (Schema::hasColumn('activity_logs', 'event_id')) {
                $table->dropConstrainedForeignId('event_id');
            }

            $dropCols = array_values(array_filter(
                ['ip_address', 'metadata'],
                static fn (string $col): bool => Schema::hasColumn('activity_logs', $col),
            ));

            if ($dropCols !== []) {
                $table->dropColumn($dropCols);
            }
        });
    }
};
