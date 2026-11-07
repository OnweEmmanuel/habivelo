import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { ForgotPassword, NO_CODE_HINT_MS } from './forgot-password';

@Component({ selector: 'app-test-stub', template: '' })
class StubPage {}

describe('ForgotPassword', () => {
  let fixture: ComponentFixture<ForgotPassword>;
  let component: ForgotPassword;
  let httpMock: HttpTestingController;
  let root: HTMLElement;

  const codeBoxes = () => [...root.querySelectorAll<HTMLInputElement>('.code input')];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ForgotPassword],
      providers: [
        provideRouter([{ path: 'app', component: StubPage }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ForgotPassword);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    root = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  function sendCodeFor(email: string): void {
    component.emailForm.setValue({ email });
    component.sendCode();
    const req = httpMock.expectOne('/api/password/code');
    expect(req.request.body).toEqual({ email });
    req.flush({ message: 'Sent', expires_in_minutes: 15, resend_after_seconds: 60 });
    fixture.detectChanges();
  }

  function paste(text: string): void {
    const event = new Event('paste', { cancelable: true }) as ClipboardEvent;
    Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } });
    codeBoxes()[0].dispatchEvent(event);
    fixture.detectChanges();
  }

  it('starts by asking for the email', () => {
    expect(root.textContent).toContain('Forgot your password?');
    expect(root.querySelector('#reset-email')).not.toBeNull();
    expect(codeBoxes().length).toBe(0);
  });

  it('shows six code boxes once the code is sent, without leaving the page', () => {
    sendCodeFor('ada@example.com');

    expect(component.step()).toBe('code');
    expect(codeBoxes().length).toBe(6);
    expect(root.textContent).toContain('ada@example.com');
    expect(component.resendIn()).toBe(60);
  });

  it('checks a pasted code straight away and reveals the new password fields', () => {
    sendCodeFor('ada@example.com');
    paste('482 913');

    expect(component.digits()).toEqual(['4', '8', '2', '9', '1', '3']);
    const verify = httpMock.expectOne('/api/password/verify');
    expect(verify.request.body).toEqual({ email: 'ada@example.com', code: '482913' });
    verify.flush({ message: 'Code confirmed.' });
    fixture.detectChanges();

    expect(component.step()).toBe('password');
    expect(root.querySelector('#reset-password')).not.toBeNull();
    expect(root.querySelector('#reset-confirm')).not.toBeNull();
  });

  it('clears the boxes and explains when the code is wrong', () => {
    sendCodeFor('ada@example.com');
    paste('000000');

    httpMock
      .expectOne('/api/password/verify')
      .flush(
        { message: 'That code is incorrect or has expired.' },
        { status: 422, statusText: 'Unprocessable' },
      );
    fixture.detectChanges();

    expect(component.step()).toBe('code');
    expect(component.digits().join('')).toBe('');
    expect(root.textContent).toContain('That code is incorrect or has expired.');
  });

  it('saves the new password and signs straight in', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl');
    sendCodeFor('ada@example.com');
    paste('482913');
    httpMock.expectOne('/api/password/verify').flush({ message: 'ok' });
    fixture.detectChanges();

    component.passwordForm.setValue({ password: 'NewPassword2', confirmPassword: 'NewPassword2' });
    component.savePassword();

    const reset = httpMock.expectOne('/api/password/reset');
    expect(reset.request.body).toEqual({
      email: 'ada@example.com',
      code: '482913',
      password: 'NewPassword2',
      password_confirmation: 'NewPassword2',
    });
    reset.flush({ message: 'Password updated.' });

    const login = httpMock.expectOne('/api/login');
    expect(login.request.body).toEqual({ email: 'ada@example.com', password: 'NewPassword2' });
    login.flush({
      token: 't',
      token_type: 'Bearer',
      user: {
        id: 1,
        name: 'Ada',
        email: 'ada@example.com',
        email_verified_at: '2026-11-07T00:00:00Z',
        preferred_currency: 'NGN',
      },
    });

    expect(navigate).toHaveBeenCalledWith('/app');
  });

  it('keeps the save button disabled until the new password meets the rules', () => {
    sendCodeFor('ada@example.com');
    paste('482913');
    httpMock.expectOne('/api/password/verify').flush({ message: 'ok' });
    fixture.detectChanges();

    const save = root.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    component.passwordForm.setValue({ password: 'weakpass', confirmPassword: 'weakpass' });
    fixture.detectChanges();
    expect(save.disabled).toBe(true);
    expect(component.passwordRules().find((r) => r.label === 'Upper case letter')?.met).toBe(false);
  });

  it('suggests checking spelling and spam if no code has arrived after a while', () => {
    vi.useFakeTimers();
    try {
      sendCodeFor('ada@exmaple.com');
      expect(root.querySelector('.no-code')).toBeNull();

      vi.advanceTimersByTime(NO_CODE_HINT_MS);
      fixture.detectChanges();

      const hint = root.querySelector('.no-code')?.textContent ?? '';
      expect(hint).toContain('No code yet?');
      expect(hint).toContain('ada@exmaple.com');

      component.changeEmail();
      fixture.detectChanges();
      expect(component.showNoCodeHint()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
