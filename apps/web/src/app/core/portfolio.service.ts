import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

export interface ActiveTenancySummary {
  id: number;
  rent_amount: number;
  rent_due_day: number;
  start_date: string;
  end_date: string;
  status: string;
  tenant: { id: number; name: string; email: string | null } | null;
}

export interface PropertyRecord {
  id: number;
  name: string;
  address: string | null;
  active_tenancies_count: number;
  active_tenancies: ActiveTenancySummary[];
  tenancies?: TenancyRecord[];
  created_at?: string;
  updated_at?: string;
}

export interface TenantRecord {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  payment_reference?: string;
  request_url?: string | null;
  active_property: { id: number; name: string; address: string | null } | null;
  active_tenancy: {
    id: number;
    rent_amount: number;
    rent_due_day: number;
    start_date: string;
    end_date: string;
    status: string;
  } | null;
  tenancies?: TenancyRecord[];
  created_at?: string;
  updated_at?: string;
}

export interface TenancyRecord {
  id: number;
  status: string;
  rent_amount: number;
  rent_due_day: number;
  start_date: string;
  end_date: string;
  property?: { id: number; name: string; address: string | null } | null;
  tenant?: { id: number; name: string; email: string | null; phone?: string | null } | null;
}

export interface PlanLimitsInfo {
  plan: string;
  can_add: boolean;
  can_add_tenancy?: boolean;
  max_properties?: number | null;
  max_tenants?: number | null;
  max_tenancies?: number | null;
  active_tenancies?: number;
}

@Injectable({ providedIn: 'root' })
export class PortfolioService {
  private readonly http = inject(HttpClient);

  listProperties(): Observable<{ properties: PropertyRecord[]; limits: PlanLimitsInfo }> {
    return this.http.get<{ properties: PropertyRecord[]; limits: PlanLimitsInfo }>('/api/properties');
  }

  getProperty(id: number): Observable<PropertyRecord> {
    return this.http
      .get<{ property: PropertyRecord }>(`/api/properties/${id}`)
      .pipe(map((r) => r.property));
  }

  createProperty(payload: { name: string; address?: string | null }): Observable<PropertyRecord> {
    return this.http
      .post<{ property: PropertyRecord }>('/api/properties', payload)
      .pipe(map((r) => r.property));
  }

  updateProperty(
    id: number,
    payload: { name?: string; address?: string | null },
  ): Observable<PropertyRecord> {
    return this.http
      .patch<{ property: PropertyRecord }>(`/api/properties/${id}`, payload)
      .pipe(map((r) => r.property));
  }

  deleteProperty(id: number): Observable<void> {
    return this.http.delete<{ message: string }>(`/api/properties/${id}`).pipe(map(() => undefined));
  }

  listTenants(): Observable<{ tenants: TenantRecord[]; limits: PlanLimitsInfo }> {
    return this.http.get<{ tenants: TenantRecord[]; limits: PlanLimitsInfo }>('/api/tenants');
  }

  createTenant(payload: {
    name: string;
    email: string;
    phone?: string | null;
  }): Observable<TenantRecord> {
    return this.http
      .post<{ tenant: TenantRecord }>('/api/tenants', payload)
      .pipe(map((r) => r.tenant));
  }

  updateTenant(
    id: number,
    payload: { name?: string; email?: string; phone?: string | null },
  ): Observable<TenantRecord> {
    return this.http
      .patch<{ tenant: TenantRecord }>(`/api/tenants/${id}`, payload)
      .pipe(map((r) => r.tenant));
  }

  deleteTenant(id: number): Observable<void> {
    return this.http.delete<{ message: string }>(`/api/tenants/${id}`).pipe(map(() => undefined));
  }

  createTenancy(payload: {
    property_id: number;
    tenant_id: number;
    rent_amount: number;
    rent_due_day: number;
    start_date: string;
    duration_months?: number;
    end_date?: string;
  }): Observable<TenancyRecord> {
    return this.http
      .post<{ tenancy: TenancyRecord }>('/api/tenancies', payload)
      .pipe(map((r) => r.tenancy));
  }

  updateTenancy(
    id: number,
    payload: {
      tenant_id?: number;
      rent_amount?: number;
      rent_due_day?: number;
      start_date?: string;
      duration_months?: number;
      end_date?: string;
    },
  ): Observable<TenancyRecord> {
    return this.http
      .patch<{ tenancy: TenancyRecord }>(`/api/tenancies/${id}`, payload)
      .pipe(map((r) => r.tenancy));
  }

  renewTenancy(
    id: number,
    payload: {
      duration_months?: number;
      end_date?: string;
      rent_amount?: number;
      rent_due_day?: number;
      start_date?: string;
    },
  ): Observable<TenancyRecord> {
    return this.http
      .post<{ tenancy: TenancyRecord }>(`/api/tenancies/${id}/renew`, payload)
      .pipe(map((r) => r.tenancy));
  }

  endTenancy(id: number): Observable<TenancyRecord> {
    return this.http
      .post<{ tenancy: TenancyRecord }>(`/api/tenancies/${id}/end`, {})
      .pipe(map((r) => r.tenancy));
  }
}
