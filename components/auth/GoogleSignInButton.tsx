"use client";

import { useEffect, useRef, useState } from "react";
import { useGoogleSignIn } from "@/hooks/useGoogleSignIn";

interface GoogleSignInButtonProps {
  /** Called when Google sign-in fails so the parent page can show the error. */
  onError?: (message: string) => void;
}

/**
 * Renders the official Google Identity Services "Continue with Google" button.
 *
 * Handles three edge-cases the naive implementation misses:
 *   1. GIS script may not be loaded yet — polls until window.google is ready.
 *   2. offsetWidth is 0 before first paint — waits for a non-zero width via
 *      ResizeObserver before calling renderButton so the button isn't invisible.
 *   3. Component may remount (HMR, navigating away and back) — clears the
 *      container and re-initialises GIS on each mount cycle.
 */
export default function GoogleSignInButton({ onError }: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { handleCredentialResponse, isLoading, error } = useGoogleSignIn();
  const [scriptReady, setScriptReady] = useState(false);

  // Surface errors to the parent page
  useEffect(() => {
    if (error && onError) onError(error);
  }, [error, onError]);

  // ── Step 1: poll until window.google.accounts.id is available ──────────────
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;
    const MAX = 60; // 60 × 250 ms = 15 s

    const poll = () => {
      const g = (window as any).google;
      if (g?.accounts?.id) {
        setScriptReady(true);
        return;
      }
      if (++attempts < MAX) {
        timer = setTimeout(poll, 250);
      }
    };

    poll();
    return () => clearTimeout(timer);
  }, []);

  // ── Step 2: once GIS is ready, wait for a painted width, then render ───────
  useEffect(() => {
    if (!scriptReady) return;

    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId || clientId.trim() === "") {
      console.warn(
        "[GoogleSignInButton] NEXT_PUBLIC_GOOGLE_CLIENT_ID is not set. " +
        "Paste your Web Client ID into .env.local."
      );
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    // Clear any previous render (handles remounts)
    container.innerHTML = "";

    const g = (window as any).google;

    const renderButton = (width: number) => {
      g.accounts.id.initialize({
        client_id: clientId,
        callback: handleCredentialResponse,
        ux_mode: "popup",
        // Cancel the One Tap prompt — we only want the button
        cancel_on_tap_outside: true,
      });

      g.accounts.id.renderButton(container, {
        theme: "outline",
        size: "large",
        text: "continue_with",
        shape: "rectangular",
        width: Math.floor(width),
        logo_alignment: "center",
      });
    };

    // If the container already has a painted width, render immediately.
    // Otherwise wait for the first ResizeObserver entry.
    if (container.offsetWidth > 0) {
      renderButton(container.offsetWidth);
      return;
    }

    const ro = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0;
      if (width > 0) {
        ro.disconnect();
        renderButton(width);
      }
    });

    ro.observe(container);
    return () => ro.disconnect();
  }, [scriptReady, handleCredentialResponse]);

  return (
    <div className="w-full flex flex-col items-center gap-2">
      {/* GIS injects its own <iframe> button here */}
      <div ref={containerRef} className="w-full min-h-[44px]">
        {/* Skeleton shown while the GIS script is still loading */}
        {!scriptReady && (
          <div className="w-full h-11 rounded-md bg-[#F1F5F9] animate-pulse flex items-center justify-center gap-2 border border-[#E2E8F0]">
            <svg className="w-5 h-5 text-[#CBD5E1]" viewBox="0 0 24 24" fill="currentColor">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            <span className="text-sm text-[#CBD5E1] font-medium">Continue with Google</span>
          </div>
        )}
      </div>

      {/* Spinner shown while the backend /api/auth/google call is in-flight */}
      {isLoading && (
        <div className="flex items-center gap-2 text-sm text-[#485F83]">
          <svg className="animate-spin h-4 w-4 text-[#00685C]" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
          Signing in with Google…
        </div>
      )}
    </div>
  );
}
