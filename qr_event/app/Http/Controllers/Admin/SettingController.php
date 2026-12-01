<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AppSetting;
use App\Services\ActivityLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class SettingController extends Controller
{
    public function updateLoginBirthdateRequirement(Request $request): RedirectResponse
    {
        abort_unless($request->user()?->isSuperAdmin(), 403, 'Only super admins can update global settings.');

        $validated = $request->validate([
            'login_with_birthdate' => ['required', 'boolean'],
        ]);

        $enabled = (bool) $validated['login_with_birthdate'];

        AppSetting::setBoolean('login_with_birthdate', $enabled);

        ActivityLogger::log(
            action: 'update_setting',
            description: sprintf(
                'Updated login setting: login_with_birthdate is now %s',
                $enabled ? 'enabled' : 'disabled'
            ),
            targetType: 'AppSetting',
            userId: $request->user()?->id,
            captureIp: true,
        );

        return back()->with('success', 'Login method setting updated successfully.');
    }
}
