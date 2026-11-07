import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

export type MaintenanceStatus = 'queued' | 'in_progress' | 'done' | 'cancelled';
export type MaintenancePriority = 'low' | 'medium' | 'high';
export type MaintenanceSource = 'landlord' | 'tenant';

export interface MaintenanceRequestRecord {
  id: number;
  title: string;
  description: string | null;
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  source: MaintenanceSource;
  property: { id: number; name: string; address: string | null } | null;
  tenant: { id: number; name: string; email: string | null; phone: string | null } | null;
  created_at?: string;
  updated_at?: string;
}

export interface PublicMaintenanceRequest {
  id: number;
  title: string;
  status: MaintenanceStatus;
  priority: MaintenancePriority;
  created_at: string | null;
  updated_at: string | null;
}

export interface PublicMaintenanceContext {
  tenant: { name: string };
  property: { name: string; address: string | null } | null;
  can_submit: boolean;
  /** This tenant's own latest reports, newest first. */
  recent_requests?: PublicMaintenanceRequest[];
}

@Injectable({ providedIn: 'root' })
export class MaintenanceService {
  private readonly http = inject(HttpClient);

  list(status?: string): Observable<{ requests: MaintenanceRequestRecord[]; open_count: number }> {
    let params = new HttpParams();
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<{ requests: MaintenanceRequestRecord[]; open_count: number }>(
      '/api/maintenance-requests',
      { params },
    );
  }

  create(payload: {
    property_id: number;
    tenant_id?: number | null;
    title: string;
    description?: string | null;
    priority?: MaintenancePriority;
    status?: MaintenanceStatus;
  }): Observable<MaintenanceRequestRecord> {
    return this.http
      .post<{ request: MaintenanceRequestRecord }>('/api/maintenance-requests', payload)
      .pipe(map((r) => r.request));
  }

  update(
    id: number,
    payload: Partial<{
      property_id: number;
      tenant_id: number | null;
      title: string;
      description: string | null;
      priority: MaintenancePriority;
      status: MaintenanceStatus;
    }>,
  ): Observable<MaintenanceRequestRecord> {
    return this.http
      .patch<{ request: MaintenanceRequestRecord }>(`/api/maintenance-requests/${id}`, payload)
      .pipe(map((r) => r.request));
  }

  remove(id: number): Observable<void> {
    return this.http
      .delete<{ message: string }>(`/api/maintenance-requests/${id}`)
      .pipe(map(() => undefined));
  }

  publicContext(token: string): Observable<PublicMaintenanceContext> {
    return this.http.get<PublicMaintenanceContext>(`/api/public/maintenance/${token}`);
  }

  publicSubmit(
    token: string,
    payload: { title: string; description?: string | null; priority?: MaintenancePriority },
  ): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`/api/public/maintenance/${token}`, payload);
  }
}
