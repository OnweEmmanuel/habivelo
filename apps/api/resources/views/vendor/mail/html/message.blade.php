@php($frontend = rtrim((string) config('app.frontend_url', config('app.url')), '/'))
<x-mail::layout>
{{-- Header --}}
<x-slot:header>
<x-mail::header :url="$frontend">
{{ config('app.name') }}
</x-mail::header>
</x-slot:header>

{{-- Body --}}
{!! $slot !!}

{{-- Subcopy --}}
@isset($subcopy)
<x-slot:subcopy>
<x-mail::subcopy>
{!! $subcopy !!}
</x-mail::subcopy>
</x-slot:subcopy>
@endisset

{{-- Footer --}}
<x-slot:footer>
<x-mail::footer>
**Rent day, without the chase.**<br>
[Privacy policy]({{ $frontend }}/privacy) · [Terms of use]({{ $frontend }}/terms)<br>
© {{ date('Y') }} {{ config('app.name') }}
</x-mail::footer>
</x-slot:footer>
</x-mail::layout>
