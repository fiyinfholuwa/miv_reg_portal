<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Daily attendance, MIV membership and accommodation type on registrations,
 * event partners, and follow-up messages.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('event_attendances', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('event_registration_id')->constrained()->cascadeOnDelete();
            $table->date('attended_on');
            $table->timestamp('checked_in_at');
            $table->foreignId('checked_in_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['event_registration_id', 'attended_on']);
            $table->index('attended_on');
        });

        // Existing check-ins become the first day of attendance.
        DB::table('event_registrations')->whereNotNull('checked_in_at')->orderBy('id')->each(function (object $registration): void {
            DB::table('event_attendances')->insert([
                'event_registration_id' => $registration->id,
                'attended_on' => Carbon::parse($registration->checked_in_at)->timezone('Africa/Lagos')->toDateString(),
                'checked_in_at' => $registration->checked_in_at,
                'checked_in_by' => $registration->checked_in_by,
                'created_at' => $registration->checked_in_at,
                'updated_at' => $registration->checked_in_at,
            ]);
        });

        Schema::table('event_registrations', function (Blueprint $table): void {
            $table->boolean('is_miv_member')->nullable()->after('needs_accommodation');
            $table->string('accommodation_type', 10)->nullable()->after('is_miv_member');
        });

        Schema::table('users', function (Blueprint $table): void {
            $table->boolean('is_miv_member')->nullable()->after('state_country');
        });

        Schema::create('partners', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('event_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('partner_inquiry_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->string('tier', 40)->default('Partner');
            $table->string('logo')->nullable();
            $table->string('website')->nullable();
            $table->text('description')->nullable();
            $table->string('contact_email')->nullable();
            $table->boolean('is_published')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('follow_ups', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->text('body');
            $table->string('audience', 30)->default('all');
            $table->json('channels');
            $table->string('trigger', 20)->default('now');
            $table->unsignedInteger('offset_hours')->default(0);
            $table->timestamp('send_at')->nullable();
            $table->string('status', 20)->default('scheduled');
            $table->timestamp('sent_at')->nullable();
            $table->unsignedInteger('recipients')->default(0);
            $table->text('error')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['status', 'trigger']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('follow_ups');
        Schema::dropIfExists('partners');

        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn('is_miv_member');
        });

        Schema::table('event_registrations', function (Blueprint $table): void {
            $table->dropColumn(['is_miv_member', 'accommodation_type']);
        });

        Schema::dropIfExists('event_attendances');
    }
};
