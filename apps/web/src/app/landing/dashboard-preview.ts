import { Component } from '@angular/core';

@Component({
  selector: 'app-dashboard-preview',
  templateUrl: './dashboard-preview.html',
  styleUrl: './dashboard-preview.scss',
})
export class DashboardPreview {
  protected readonly summary = [
    { label: 'Properties', value: '6' },
    { label: 'Active tenants', value: '11' },
    { label: 'Collected', value: 'R 64k' },
    { label: 'Open requests', value: '3' },
  ] as const;

  protected readonly chart = [
    { label: 'Jan', expected: 72, collected: 68 },
    { label: 'Feb', expected: 74, collected: 70 },
    { label: 'Mar', expected: 78, collected: 76 },
    { label: 'Apr', expected: 80, collected: 71 },
    { label: 'May', expected: 82, collected: 80 },
    { label: 'Jun', expected: 84, collected: 79 },
  ] as const;

  protected readonly payments = [
    { tenant: 'S. Naidoo', property: 'Flat 4B', amount: 'R 8,500', status: 'due' as const },
    { tenant: 'M. Dlamini', property: 'Garden Cottage', amount: 'R 6,200', status: 'paid' as const },
    { tenant: 'A. Pillay', property: 'Unit 12', amount: 'R 9,100', status: 'overdue' as const },
  ];

  protected readonly maintenance = [
    { title: 'Leaking tap', place: 'Flat 4B', status: 'In progress' },
    { title: 'Gate motor', place: 'Garden Cottage', status: 'Queued' },
  ] as const;
}
