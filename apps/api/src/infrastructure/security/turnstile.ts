export interface TurnstileVerificationResult {
  success: boolean;
  errorCodes?: string[];
}

interface CloudflareSiteVerifyResponse {
  success: boolean;
  'error-codes'?: string[];
}

export class TurnstileVerifier {
  constructor(
    private readonly secretKey: string,
    private readonly isProduction: boolean,
  ) {}

  async verify(token: string, remoteIp?: string): Promise<TurnstileVerificationResult> {
    if (!token || token.length < 4) {
      return { success: false, errorCodes: ['missing-input-response'] };
    }

    // In local dev/test without a Cloudflare Turnstile key, allow explicit dev token
    if (!this.secretKey) {
      if (!this.isProduction && token.startsWith('dev-turnstile-')) {
        return { success: true };
      }
      return { success: false, errorCodes: ['turnstile-not-configured'] };
    }

    const body = new URLSearchParams({
      secret: this.secretKey,
      response: token,
    });
    if (remoteIp) {
      body.set('remoteip', remoteIp);
    }

    try {
      const response = await fetch(
        'https://challenges.cloudflare.com/turnstile/v0/siteverify',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: body.toString(),
          signal: AbortSignal.timeout(5_000),
        },
      );

      if (!response.ok) {
        return { success: false, errorCodes: [`http-${response.status}`] };
      }

      const data = (await response.json()) as CloudflareSiteVerifyResponse;
      return {
        success: Boolean(data.success),
        errorCodes: data['error-codes'],
      };
    } catch {
      return { success: false, errorCodes: ['turnstile-network-error'] };
    }
  }
}
