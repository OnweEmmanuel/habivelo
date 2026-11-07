<?php

namespace App\Mail;

use App\Models\RentCharge;
use App\Models\Tenant;
use App\Models\User;
use App\Services\ExchangeRateService;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class RentDueReminderMail extends Mailable
{
    use Queueable, SerializesModels;

    /**
     * @param  array{bank_name: string, account_name: string, account_number: string, payment_note: string}  $paymentDetails
     */
    public function __construct(
        public readonly RentCharge $charge,
        public readonly Tenant $tenant,
        public readonly User $landlord,
        public readonly string $propertyName,
        public readonly array $paymentDetails,
        public readonly string $maintenanceUrl,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Rent due today — '.$this->propertyName,
        );
    }

    public function content(): Content
    {
        $rates = app(ExchangeRateService::class);
        $currency = strtoupper($this->landlord->preferred_currency ?: ExchangeRateService::BASE_CURRENCY);

        $landlordNote = filled($this->landlord->payment_note)
            ? (string) $this->landlord->payment_note
            : null;

        return new Content(
            markdown: 'mail.rent-due-reminder',
            with: [
                'tenantName' => $this->tenant->name,
                'propertyName' => $this->propertyName,
                'amountLabel' => $rates->formatFromNgn((float) $this->charge->amount, $currency),
                'dueDate' => $this->charge->due_date?->format('l j F Y'),
                'paymentReference' => $this->tenant->payment_reference,
                'bankName' => $this->paymentDetails['bank_name'],
                'accountName' => $this->paymentDetails['account_name'],
                'accountNumber' => $this->paymentDetails['account_number'],
                'landlordNote' => $landlordNote,
                'maintenanceUrl' => $this->maintenanceUrl,
            ],
        );
    }
}
