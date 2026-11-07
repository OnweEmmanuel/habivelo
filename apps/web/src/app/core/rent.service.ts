import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

export type RentDisplayStatus = 'upcoming' | 'due' | 'overdue' | 'paid';

export interface RentChargeRecord {
  id: number;
  tenancy_id: number;
  due_date: string;
  amount: number;
  status: 'pending' | 'paid';
  display_status: RentDisplayStatus;
  paid_at: string | null;
  tenancy?: {
    id: number;
    status: string;
    rent_due_day: number;
    start_date: string;
    end_date: string;
    property: { id: number; name: string; address: string | null } | null;
    tenant: {
      id: number;
      name: string;
      email: string | null;
      phone?: string | null;
      payment_reference?: string | null;
      /** The tenant's personal repair-report page. */
      request_url?: string | null;
    } | null;
  };
}

export interface RentScheduleResponse {
  tenancy: NonNullable<RentChargeRecord['tenancy']> & {
    rent_amount: number;
  };
  charges: RentChargeRecord[];
  summary: {
    total: number;
    paid: number;
    pending: number;
    expected_total: number;
    collected_total: number;
  };
}

@Injectable({ providedIn: 'root' })
export class RentService {
  private readonly http = inject(HttpClient);

  listCurrent(): Observable<RentChargeRecord[]> {
    return this.http
      .get<{ charges: RentChargeRecord[] }>('/api/rent-charges')
      .pipe(map((r) => r.charges));
  }

  schedule(tenancyId: number): Observable<RentScheduleResponse> {
    return this.http.get<RentScheduleResponse>(`/api/tenancies/${tenancyId}/rent-charges`);
  }

  markPaid(id: number): Observable<RentChargeRecord> {
    return this.http
      .post<{ charge: RentChargeRecord }>(`/api/rent-charges/${id}/pay`, {})
      .pipe(map((r) => r.charge));
  }

  markUnpaid(id: number): Observable<RentChargeRecord> {
    return this.http
      .post<{ charge: RentChargeRecord }>(`/api/rent-charges/${id}/unpay`, {})
      .pipe(map((r) => r.charge));
  }
}
