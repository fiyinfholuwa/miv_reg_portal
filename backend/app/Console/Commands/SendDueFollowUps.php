<?php

namespace App\Console\Commands;

use App\Services\FollowUpService;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('follow-ups:send-due')]
#[Description('Send follow-ups whose time has come (also runs automatically after API requests)')]
class SendDueFollowUps extends Command
{
    public function handle(FollowUpService $followUps): int
    {
        $count = $followUps->sendDue();
        $this->info("Sent {$count} follow-up(s).");

        return self::SUCCESS;
    }
}
