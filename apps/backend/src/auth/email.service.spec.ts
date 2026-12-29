import { ServiceUnavailableException } from '@nestjs/common';
import { AuthEmailService } from './email.service';

describe('AuthEmailService', () => {
  const originalEnv = { ...process.env };
  let service: AuthEmailService;
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    process.env.NODE_ENV = 'test';
    process.env.WEB_APP_ORIGIN = 'https://store.cartiva.example';
    process.env.RESEND_API_KEY = 'test-resend-key';
    process.env.EMAIL_FROM = 'CARTIVA <no-reply@example.com>';
    fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
    } as Response);
    service = new AuthEmailService();
  });

  afterEach(() => {
    fetchMock.mockRestore();
    process.env = { ...originalEnv };
  });

  it('sends verification links to the web application origin', async () => {
    await service.sendVerificationEmail('user@example.com', 'v'.repeat(48));

    const request = fetchMock.mock.calls[0][1] as RequestInit;
    const payload = JSON.parse(request.body as string) as { html: string };
    expect(payload.html).toContain(
      'https://store.cartiva.example/verify-email?token=' + 'v'.repeat(48),
    );
    expect(payload.html).not.toContain('localhost:3000');
  });

  it('sends password reset links to the web application origin', async () => {
    await service.sendPasswordResetEmail('user@example.com', 'r'.repeat(48));

    const request = fetchMock.mock.calls[0][1] as RequestInit;
    const payload = JSON.parse(request.body as string) as { html: string };
    expect(payload.html).toContain(
      'https://store.cartiva.example/reset-password?token=' + 'r'.repeat(48),
    );
  });

  it('uses the local web origin by default outside production', async () => {
    delete process.env.WEB_APP_ORIGIN;
    await service.sendVerificationEmail('user@example.com', 'v'.repeat(48));

    const request = fetchMock.mock.calls[0][1] as RequestInit;
    const payload = JSON.parse(request.body as string) as { html: string };
    expect(payload.html).toContain('http://localhost:3001/verify-email?token=');
  });

  it('requires an explicit web origin in production', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.WEB_APP_ORIGIN;

    await expect(
      service.sendVerificationEmail('user@example.com', 'v'.repeat(48)),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects non-http web origins', async () => {
    process.env.WEB_APP_ORIGIN = 'javascript:alert(1)';

    await expect(
      service.sendVerificationEmail('user@example.com', 'v'.repeat(48)),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
