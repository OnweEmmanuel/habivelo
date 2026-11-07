import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TenantRecord } from '../core/portfolio.service';
import { ShareRepairLink } from './share-repair-link';

const baseTenant: TenantRecord = {
  id: 1,
  name: 'Amara Nwosu',
  email: 'amara@example.com',
  phone: '+234 803 555 0142',
  request_url: 'https://habivelo.test/report/abc123',
  active_property: { id: 9, name: 'Admiralty Court', address: null },
  active_tenancy: null,
};

describe('ShareRepairLink', () => {
  let fixture: ComponentFixture<ShareRepairLink>;

  function render(tenant: TenantRecord): HTMLElement {
    fixture = TestBed.createComponent(ShareRepairLink);
    fixture.componentRef.setInput('tenant', tenant);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ShareRepairLink] }).compileComponents();
  });

  it('opens a WhatsApp chat with the tenant when their number is international', () => {
    const root = render(baseTenant);
    const href = root.querySelector<HTMLAnchorElement>('[data-way="whatsapp"]')!.href;

    expect(href.startsWith('https://wa.me/2348035550142?text=')).toBe(true);
    const text = decodeURIComponent(href.split('text=')[1]);
    expect(text).toContain('Hi Amara');
    expect(text).toContain('Admiralty Court');
    expect(text).toContain('https://habivelo.test/report/abc123');
  });

  it('falls back to the WhatsApp chat picker when the number has no country code', () => {
    const root = render({ ...baseTenant, phone: '0803 555 0142' });
    const href = root.querySelector<HTMLAnchorElement>('[data-way="whatsapp"]')!.href;

    expect(href.startsWith('https://wa.me/?text=')).toBe(true);
  });

  it('prepares an email to the tenant with the link', () => {
    const root = render(baseTenant);
    const href = root.querySelector<HTMLAnchorElement>('[data-way="email"]')!.href;

    expect(href.startsWith('mailto:amara@example.com?subject=')).toBe(true);
    expect(decodeURIComponent(href)).toContain('https://habivelo.test/report/abc123');
  });

  it('shows the link so it can be copied by hand', () => {
    const root = render(baseTenant);
    expect(root.querySelector<HTMLInputElement>('#repair-link')!.value).toBe(
      'https://habivelo.test/report/abc123',
    );
  });
});
