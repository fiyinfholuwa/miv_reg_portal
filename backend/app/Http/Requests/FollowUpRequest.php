<?php

namespace App\Http\Requests;

use App\Models\FollowUp;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class FollowUpRequest extends FormRequest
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
            'event' => ['required', 'string', Rule::exists('events', 'slug')],
            'title' => ['required', 'string', 'max:160'],
            'body' => ['required', 'string', 'max:5000'],
            'audience' => ['required', Rule::in(FollowUp::AUDIENCES)],
            'channels' => ['required', 'array', 'min:1'],
            'channels.*' => ['string', 'distinct', Rule::in(FollowUp::CHANNELS)],
            'trigger' => ['required', Rule::in(FollowUp::TRIGGERS)],
            'offset_hours' => ['exclude_unless:trigger,before_event,after_event', 'required', 'integer', 'min:0', 'max:2160'],
            'send_at' => ['exclude_unless:trigger,scheduled', 'required', 'date', 'after:now'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return ['channels.required' => 'Choose email, push or both.', 'channels.min' => 'Choose email, push or both.', 'send_at.after' => 'Pick a time in the future.'];
    }
}
