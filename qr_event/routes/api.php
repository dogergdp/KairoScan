<?php

use App\Models\Event;
use App\Services\QRCodeService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

Route::match(['get', 'options'], '/health', function () {
    $corsHeaders = [
        'Access-Control-Allow-Origin' => '*',
        'Access-Control-Allow-Methods' => 'GET, OPTIONS',
        'Access-Control-Allow-Headers' => 'Accept, Content-Type',
        'Cache-Control' => 'no-store, no-cache, must-revalidate',
    ];

    if (request()->isMethod('options')) {
        return response('', 204, $corsHeaders);
    }

    try {
        DB::select('SELECT 1');

        return response()->json([
            'status' => 'ok',
            'app' => 'ready',
            'db' => 'ok',
        ], 200, $corsHeaders);
    } catch (\Throwable) {
        return response()->json([
            'status' => 'warming',
            'app' => 'ready',
            'db' => 'connecting',
        ], 503, $corsHeaders);
    }
});

Route::get('/events/{event}/qr-code', function (Event $event) {
    $user = request()->user();

    if (! $user || ! $user->isAdmin() || ! $user->canAccessEvent($event)) {
        return response()->json(['error' => 'Unauthorized'], 403);
    }

    return response()->json([
        'url' => QRCodeService::generateQRUrl($event->id),
        'eventId' => $event->id,
    ]);
})->middleware(['web', 'auth', 'admin', 'throttle:api']);
