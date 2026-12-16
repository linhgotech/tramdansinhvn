interface SiteVerifyResponse {
  success: boolean;
  'error-codes'?: string[];
}

export class TurnstileVerifier {
  constructor(
    private readonly secretKey: string,
    private readonly isProduction: boolean,
  ) {}

  async verify(
    token: string,
    remoteIp?: string,
    allowMissingInDev = false,
  ): Promise<{ success: boolean; errorCodes?: string[] }> {
    if (!token || token.length < 4) {
      if (!this.isProduction && allowMissingInDev) return { success: true };
      return { success: false, errorCodes: ['missing-input-response'] };
    }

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
    if (remoteIp) body.set('remoteip', remoteIp);

    try {
      const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
        signal: AbortSignal.timeout(5_000),
      });
      if (!res.ok) return { success: false, errorCodes: [`http-${res.status}`] };
      const data = (await res.json()) as SiteVerifyResponse;
      return { success: Boolean(data.success), errorCodes: data['error-codes'] };
    } catch {
      return { success: false, errorCodes: ['turnstile-network-error'] };
    }
  }
}
