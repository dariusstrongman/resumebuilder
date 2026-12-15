interface Window {
  __atshackPaySession?: string;
  ATSAnalytics?: {
    track(event: string, params: Record<string, string | number>): void;
    toolStart(tool: string): void;
    rememberCheckout(session: string, details: { resumeId: string }): void;
    checkoutDetails(session: string): { resumeId?: string } | null;
    trackPurchase(
      session: string,
      tool: string,
      value: number,
      itemId: string,
      itemName: string,
    ): Promise<void>;
  };
}
