export interface SessionTransport {
  getAccessToken(): Promise<string>;
  getGeneration(): string | number;
  refreshAfter401(rejectedToken?: string): Promise<string>;
  reconcile?(): Promise<void>;
  assertCurrent?(): Promise<void>;
}
