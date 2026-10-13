<x-mail::message>
# Rent due today

Hi {{ $tenantName }},

This is a reminder that your rent for **{{ $propertyName }}** is due today.

**Amount due:** {{ $amountLabel }}  
**Due date:** {{ $dueDate }}

## How to pay

- **Bank:** {{ $bankName }}
- **Account name:** {{ $accountName }}
- **Account number:** {{ $accountNumber }}
- **Note:** {{ $paymentReference }} (your unique reference number)

@if ($landlordNote)
{{ $landlordNote }}
@endif

Need something fixed at the property?

<x-mail::button :url="$maintenanceUrl">
Report a maintenance issue
</x-mail::button>

Thanks,<br>
{{ config('app.name') }}
</x-mail::message>
