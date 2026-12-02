<?php

namespace App\Http\Requests;

use App\Models\EventRegistration;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Shape checks only; EventService checks the values against the event's own options.
 */
class EventRegistrationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'attendance_mode' => ['nullable', 'string', 'max:100'],
            'attendance_days' => ['nullable', 'array', 'max:31'],
            'attendance_days.*' => ['string', 'max:40'],
            'needs_accommodation' => ['sometimes', 'boolean'],
            'accommodation_type' => ['nullable', 'string', Rule::in(EventRegistration::ACCOMMODATION_TYPES)],
            'is_miv_member' => ['nullable', 'boolean'],
        ];
    }
}
