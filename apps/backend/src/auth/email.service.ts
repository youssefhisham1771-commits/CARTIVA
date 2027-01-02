import { Injectable, ServiceUnavailableException } from '@nestjs/common';

@Injectable()
export class AuthEmailService {
  async sendVerificationEmail(email: string, token: string): Promise<void> {
    const url = this.buildUrl('/verify-email', token);
    await this.send(email, 'Verify your CARTIVA email', this.message(
      'Verify your email address',
      'Confirm your email to finish creating your CARTIVA account.',
      url,
      'Verify email',
    ));
  }

  async sendStoreInvitationEmail(email: string, token: string, storeName: string): Promise<void> {
    const url = this.buildUrl('/accept-store-invitation', token);
    const safeStoreName = storeName.replace(/[&<>"']/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    })[character] ?? character);
    await this.send(email, `Invitation to join ${safeStoreName} on CARTIVA`, this.message(
      'You have been invited to a CARTIVA store',
      `You were invited to join ${safeStoreName}. Sign in with this email address to accept the invitation.`,
      url,
      'Accept invitation',
    ));
  }

  async sendPasswordResetEmail(email: string, token: string): Promise<void> {
    const url = this.buildUrl('/reset-password', token);
    await this.send(email, 'Reset your CARTIVA password', this.message(
      'Reset your password',
      'Use the link below to choose a new CARTIVA password. If you did not request this, you can ignore this email.',
      url,
      'Reset password',
    ));
  }

  private buildUrl(path: string, token: string): string {
    const configuredOrigin = process.env.WEB_APP_ORIGIN;
    const origin = configuredOrigin ??
      (process.env.NODE_ENV === 'production' ? undefined : 'http://localhost:3001');

    if (!origin) {
      throw new ServiceUnavailableException('Web application URL is not configured');
    }

    let baseUrl: URL;
    try {
      baseUrl = new URL(origin);
    } catch {
      throw new ServiceUnavailableException('Web application URL is invalid');
    }

    if (
      !['http:', 'https:'].includes(baseUrl.protocol) ||
      baseUrl.username ||
      baseUrl.password
    ) {
      throw new ServiceUnavailableException('Web application URL is invalid');
    }

    const url = new URL(path, baseUrl);
    url.searchParams.set('token', token);
    return url.toString();
  }

  private message(title: string, description: string, url: string, action: string): string {
    return `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#172033">
      <h2>${title}</h2><p>${description}</p>
      <p><a href="${url}" style="display:inline-block;padding:12px 18px;background:#172033;color:#fff;text-decoration:none;border-radius:6px">${action}</a></p>
      <p>If the button does not work, copy this link:</p><p>${url}</p>
      <p>This link is single-use and expires automatically.</p>
    </body></html>`;
  }

  private async send(to: string, subject: string, html: string): Promise<void> {
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM;

    if (!apiKey || !from) {
      if (process.env.NODE_ENV !== 'production') {
        // Local development only: the link is printed so the flow can be tested without a provider.
        const match = html.match(/href="([^"]+)"/);
        process.stdout.write(`[CARTIVA DEV EMAIL] to=${to} subject=${subject} link=${match?.[1] ?? '(missing)'}\n`);
        return;
      }
      throw new ServiceUnavailableException('Email delivery is not configured');
    }

    let response: Response;
    try {
      response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from, to: [to], subject, html }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new ServiceUnavailableException('Email delivery is temporarily unavailable');
    }

    if (!response.ok) {
      throw new ServiceUnavailableException('Email delivery is temporarily unavailable');
    }
  }
}
