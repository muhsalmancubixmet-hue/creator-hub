import { authService } from "./auth-service";

/**
 * Legacy compatibility shim backed strictly by real JWT session state.
 * Never permits unauthenticated demo bypasses or synthetic demo identities.
 */
export const demoAuth = {
  isSignedIn: (): boolean => authService.isAuthenticated(),
  getEmail: (): string | null => authService.getEmailFromToken(),
  isDemoUser: (): boolean => false,
  signOut: async (): Promise<void> => {
    await authService.logout();
  },
};
