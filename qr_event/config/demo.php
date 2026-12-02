<?php

return [
    'enabled' => filter_var(env('APP_DEMO_MODE', false), FILTER_VALIDATE_BOOLEAN),
    'reset_interval_hours' => max(1, (int) env('DEMO_RESET_HOURS', 2)),

    // Hard caps when APP_DEMO_MODE=true to prevent spam & cloud bill abuse
    'max_events' => max(1, (int) env('DEMO_MAX_EVENTS', 10)),
    'max_guests_per_event' => max(1, (int) env('DEMO_MAX_GUESTS_PER_EVENT', 100)),
    'max_csv_rows' => max(1, (int) env('DEMO_MAX_CSV_ROWS', 50)),
    'allow_banner_uploads' => filter_var(env('DEMO_ALLOW_BANNER_UPLOADS', false), FILTER_VALIDATE_BOOLEAN),

    // Seeded accounts that cannot have their email/password/passkeys changed or be deleted in demo mode
    'protected_emails' => [
        'admin@eventqr.demo',
        'payment@eventqr.demo',
        'staff1@eventqr.demo',
        'staff2@eventqr.demo',
        'scanner@eventqr.demo',
    ],
];
