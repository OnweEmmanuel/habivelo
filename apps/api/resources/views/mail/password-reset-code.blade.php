<x-mail::message>
<p class="eyebrow">Password reset</p>

# Your reset code

Hi {{ $name }}, enter this code on the Habivelo reset page to choose a new password.

<table class="code-table" align="center" cellpadding="0" cellspacing="0" role="presentation">
<tr>
@foreach (str_split($code) as $i => $digit)
@if ($i > 0)
<td class="code-gap">&nbsp;</td>
@endif
<td class="code-digit" align="center" valign="middle">{{ $digit }}</td>
@endforeach
</tr>
</table>

<p style="text-align: center;">Expires in <strong>{{ $expiresInMinutes }} minutes</strong> and works once.</p>

<x-mail::panel>
**Didn't ask for this?** You can ignore this email. Your password stays the same, and the code stops working on its own.
</x-mail::panel>

Thanks,<br>
The {{ config('app.name') }} team
</x-mail::message>
