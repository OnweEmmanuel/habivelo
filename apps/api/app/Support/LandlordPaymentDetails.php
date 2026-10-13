<?php

namespace App\Support;

use App\Models\User;

final class LandlordPaymentDetails
{
    /**
     * @return array{bank_name: string, account_name: string, account_number: string, payment_note: string}
     */
    public static function for(User $landlord): array
    {
        return [
            'bank_name' => filled($landlord->bank_name) ? (string) $landlord->bank_name : 'Demo Bank',
            'account_name' => filled($landlord->account_name) ? (string) $landlord->account_name : 'Habivelo Demo Landlord',
            'account_number' => filled($landlord->account_number) ? (string) $landlord->account_number : '0123456789',
            'payment_note' => filled($landlord->payment_note)
                ? (string) $landlord->payment_note
                : 'Demo payment details — replace these on your Habivelo Account page.',
        ];
    }
}
