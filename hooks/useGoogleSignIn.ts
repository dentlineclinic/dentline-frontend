// hooks/useGoogleSignIn.ts
import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { googleSignIn } from "@/services/authService";
import { applyAuthSuccess } from "@/lib/auth";

/**
 * Handles the entire Google Sign-In flow for patients.
 *
 *   1. Receives the raw GIS credential object (the GIS `callback` argument).
 *   2. POSTs the idToken to POST /api/auth/google.
 *   3a. profileComplete === true  → store tokens, go to /patient.
 *   3b. profileComplete === false → store tokens, go to /auth/complete-profile.
 *
 * Usage inside a Client Component:
 *   const { handleCredentialResponse, isLoading, error } = useGoogleSignIn();
 *   google.accounts.id.initialize({ client_id: "...", callback: handleCredentialResponse });
 */
export function useGoogleSignIn() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const handleCredentialResponse = useCallback(
    async (credentialResponse: { credential: string }) => {
      const idToken = credentialResponse.credential;
      if (!idToken) return;

      setIsLoading(true);
      setError(null);

      try {
        const data = await googleSignIn({ idToken });

        // Store tokens + role using the same helper as the email/password flow
        applyAuthSuccess({
          accessToken: data.accessToken,
          refreshToken: data.refreshToken,
          role: data.role,
          tokenType: data.tokenType,
          mustChangePassword: data.mustChangePassword,
        });

        if (!data.profileComplete) {
          // Brand-new Google patient — must fill in clinical fields first
          router.push("/auth/complete-profile");
        } else {
          // Returning patient — go straight to the dashboard
          router.push("/patient");
        }
      } catch (err: unknown) {
        const raw =
          err instanceof Error
            ? err.message
            : "Google sign-in failed. Please try again.";

        // Map specific backend messages to friendlier copy where needed
        const lower = raw.toLowerCase();
        let friendly = raw;

        if (lower.includes("invalid google id token")) {
          friendly = "Google sign-in failed. Please try again.";
        } else if (lower.includes("account is locked")) {
          friendly = "Your account is temporarily locked. Please try again later.";
        }
        // All other backend messages (email conflict, unverified account, etc.)
        // are already user-friendly per the spec — pass them through as-is.

        setError(friendly);
      } finally {
        setIsLoading(false);
      }
    },
    [router]
  );

  return { handleCredentialResponse, isLoading, error, clearError };
}
