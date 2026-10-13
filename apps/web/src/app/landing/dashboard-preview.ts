import { Component } from '@angular/core';

@Component({
  selector: 'app-dashboard-preview',
  templateUrl: './dashboard-preview.html',
  styleUrl: './dashboard-preview.scss',
})
export class DashboardPreview {
  protected readonly summary = [
    { label: 'Expected', value: '₦8.1M' },
    { label: 'Collected', value: '₦6.4M' },
    { label: 'Outstanding', value: '₦1.2M' },
    { label: 'Overdue', value: '₦500k' },
  ] as const;

  protected readonly collection = {
    percent: 79,
    hint: '₦6.4M of ₦8.1M · 9 of 11 paid',
    mix: [
      { key: 'paid' as const, label: 'Paid', amount: '₦6.4M', width: 79 },
      { key: 'outstanding' as const, label: 'Outstanding', amount: '₦1.2M', width: 15 },
      { key: 'overdue' as const, label: 'Overdue', amount: '₦500k', width: 6 },
    ],
  };

  protected readonly chart = [
    { label: 'Jan', expected: 72, collected: 68 },
    { label: 'Feb', expected: 74, collected: 70 },
    { label: 'Mar', expected: 78, collected: 76 },
    { label: 'Apr', expected: 80, collected: 71 },
    { label: 'May', expected: 82, collected: 80 },
    { label: 'Jun', expected: 84, collected: 79 },
  ] as const;

  protected readonly payments = [
    { tenant: 'S. Okonkwo', property: 'Flat 4B', amount: '₦850,000', status: 'due' as const },
    { tenant: 'M. Adeyemi', property: 'Garden Cottage', amount: '₦620,000', status: 'paid' as const },
    { tenant: 'A. Ibrahim', property: 'Unit 12', amount: '₦910,000', status: 'overdue' as const },
  ];

  protected readonly maintenance = [
    { title: 'Leaking tap', place: 'Flat 4B', status: 'In progress' },
    { title: 'Gate motor', place: 'Garden Cottage', status: 'Queued' },
  ] as const;
}
