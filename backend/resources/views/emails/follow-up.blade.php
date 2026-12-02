@extends('emails.layout', ['subject' => $title])

@section('content')
<p style="margin-top:0;font-size:12px;font-weight:bold;letter-spacing:.08em;text-transform:uppercase;color:#a82e26;">{{ $eventTitle }}</p>
<h1 style="margin-top:0;color:#03284a;">{{ $title }}</h1>
<p style="white-space:pre-line;">{{ $body }}</p>
@endsection
