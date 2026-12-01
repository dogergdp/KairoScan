<?php

namespace App\Actions\Passkeys;

use Spatie\LaravelPasskeys\Actions\ConfigureCeremonyStepManagerFactoryAction as BaseAction;
use Webauthn\CeremonyStep\CeremonyStepManagerFactory;

class ConfigureCeremonyStepManagerFactoryAction extends BaseAction
{
    public function execute(): CeremonyStepManagerFactory
    {
        $csmFactory = parent::execute();

        // Browsers treat localhost as a secure context for WebAuthn over HTTP during local development.
        // Production domains still strictly require HTTPS.
        if (! app()->isProduction()) {
            $csmFactory->setSecuredRelyingPartyId(['localhost']);
        }

        return $csmFactory;
    }
}
