export type AuthTokenStorage = {
  saveToken(token: string): Promise<void>;
  readToken(): Promise<string | null>;
  clearToken(): Promise<void>;
};

export function setAuthTokenStorage(storage: AuthTokenStorage): void;
export const authTokenStorage: AuthTokenStorage;

export function getSharedDependencies(options: { eager: boolean }): Record<
  string,
  {
    singleton: boolean;
    eager: boolean;
    version: string;
    requiredVersion: string;
  }
>;
