'use client';

import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { Elements } from '@stripe/react-stripe-js';
import { loadStripe, type StripeElementsOptions } from '@stripe/stripe-js';

// Get publishable key - Next.js makes NEXT_PUBLIC_* vars available at runtime
const getPublishableKey = () => {
  if (typeof window !== 'undefined') {
    // Client-side: env vars are injected at build time
    return process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || 'pk_test_51Q0pbmFBtY57UaRLMWPtXQvi6ckLpBoiu9Yjqgvp8eSCCSnCPFXnewkKhMJIciWoByxhEicv6CXyhA1Vq1dmmkSs00hDPdEu5B';
  }
  return '';
};

// Load Stripe - must be called inside component or use lazy loading
const getStripePromise = () => {
  const key = getPublishableKey();
  if (!key) {
    return null;
  }
  return loadStripe(key);
};

interface StripeProviderProps {
  children: ReactNode;
}

/**
 * Wraps the application with Stripe Elements provider.
 * Gracefully degrades when publishable key is missing (e.g., local dev without Stripe).
 */
export function StripeProvider({ children }: StripeProviderProps) {
  const options = useMemo<StripeElementsOptions>(
    () => ({
      appearance: {
        theme: 'stripe',
        variables: {
          colorPrimary: '#2563eb',
        },
      },
      loader: 'auto',
    }),
    []
  );

  // Load Stripe promise inside component to ensure env vars are available
  const stripePromise = useMemo(() => {
    const key = getPublishableKey();
    if (!key) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn('Stripe publishable key is missing. Payment UI is disabled.');
        console.warn('Make sure NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY is set in .env.local');
      }
      return null;
    }
    return loadStripe(key);
  }, []);

  // Always wrap with Elements, even if key is missing
  // This allows components to check for Stripe availability using useStripe()
  // Components should handle the null case gracefully
  return (
    <Elements stripe={stripePromise} options={options}>
      {children}
    </Elements>
  );
}

