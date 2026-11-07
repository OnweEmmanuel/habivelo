<x-mail::message>
<p class="eyebrow">Almost there</p>

# Verify your email

Hi {{ $name }}, welcome to Habivelo. Confirm this is your email address and your landlord workspace is ready to go.

<x-mail::button :url="$url">
Verify my email
</x-mail::button>

<p style="text-align: center;">The link expires in <strong>{{ $expiresInMinutes }} minutes</strong>.</p>

<x-mail::panel>
**Once you're in:** add your first property, add a tenant and their lease, and Habivelo starts tracking rent and sending reminders for you.
</x-mail::panel>

If you didn't create a Habivelo account, you can ignore this email.

Thanks,<br>
The {{ config('app.name') }} team

<x-slot:subcopy>
Button not working? Paste this link into your browser:
<span class="break-all">[{{ $url }}]({{ $url }})</span>
</x-slot:subcopy>
</x-mail::message>
