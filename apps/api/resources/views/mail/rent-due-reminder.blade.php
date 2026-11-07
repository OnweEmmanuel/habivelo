<x-mail::message>
<p class="eyebrow">Rent reminder</p>

# Rent due today

Hi {{ $tenantName }}, this is a friendly reminder that your rent for **{{ $propertyName }}** is due today.

<x-mail::panel>
<p style="font-size: 12px; letter-spacing: 2px; text-transform: uppercase; color: #6b7380; margin-bottom: 4px;">Amount due</p>
<p style="font-family: 'Bricolage Grotesque', 'Plus Jakarta Sans', Helvetica, Arial, sans-serif; font-size: 30px; font-weight: 800; color: #dfe5eb; margin-bottom: 4px;">{{ $amountLabel }}</p>
<p>Due {{ $dueDate }}</p>
</x-mail::panel>

## How to pay

<x-mail::table>
| | |
|:--|--:|
| Bank | **{{ $bankName }}** |
| Account name | **{{ $accountName }}** |
| Account number | **{{ $accountNumber }}** |
| Reference | **{{ $paymentReference }}** |
</x-mail::table>

Please add **{{ $paymentReference }} (your unique reference number)** as the payment note so your landlord can match it quickly.

@if ($landlordNote)
<x-mail::panel>
**A note from your landlord:** {{ $landlordNote }}
</x-mail::panel>
@endif

## Something needs fixing?

Tell your landlord about a repair in a minute. No account needed.

<x-mail::button :url="$maintenanceUrl">
Report a maintenance issue
</x-mail::button>

Thanks,<br>
{{ config('app.name') }}
</x-mail::message>
