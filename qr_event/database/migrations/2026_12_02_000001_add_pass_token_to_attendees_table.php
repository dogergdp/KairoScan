<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (! Schema::hasColumn('attendees', 'pass_token')) {
            Schema::table('attendees', function (Blueprint $table) {
                $table->string('pass_token', 64)->nullable()->unique()->after('ticket_code');
            });
        }

        // Backfill opaque pass tokens for existing attendees so /pass/{token} works immediately.
        DB::table('attendees')
            ->whereNull('pass_token')
            ->orderBy('id')
            ->chunkById(500, function ($rows): void {
                foreach ($rows as $row) {
                    do {
                        $token = Str::random(32);
                    } while (DB::table('attendees')->where('pass_token', $token)->exists());

                    DB::table('attendees')
                        ->where('id', $row->id)
                        ->update(['pass_token' => $token]);
                }
            });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasColumn('attendees', 'pass_token')) {
            Schema::table('attendees', function (Blueprint $table) {
                $table->dropUnique(['pass_token']);
                $table->dropColumn('pass_token');
            });
        }
    }
};
