'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CardElement, useElements, useStripe } from '@stripe/react-stripe-js';
import type { StripeCardElementChangeEvent } from '@stripe/stripe-js';
import { useAuth } from '@/context/AuthProvider';
import { useBookingDetail } from '@/hooks/useBookingDetail';
import { useBookingPayments, usePaymentIntent, useProcessPayment } from '@/hooks/usePayment';
import type { Dictionary } from '@/lib/dictionaries';
import type { Locale } from '@/lib/constants';
import type { PaymentIntentResponse } from '@/types/payment';

interface PaymentClientProps {
  locale: Locale;
  bookingId: string;
  dict: Dictionary;
}

type PaymentState = 'idle' | 'processing' | 'success' | 'error';

const formatter = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency: 'USD',
});

export default function PaymentClient({ locale, bookingId, dict }: PaymentClientProps) {
  const router = useRouter();
  const stripe = useStripe();
  const elements = useElements();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();

  // Check if Stripe is available - show error if not
  if (!stripe || !elements) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <h2 className="text-xl font-semibold text-red-800 mb-2">Stripe Payment Not Available</h2>
          <p className="text-red-700 mb-4">
            Stripe payment processing is not configured. Please ensure{' '}
            <code className="bg-red-100 px-2 py-1 rounded">NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY</code> is set in your environment variables.
          </p>
          <button
            onClick={() => router.back()}
            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-md"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const { booking, isLoading: bookingLoading, error: bookingError, refresh } = useBookingDetail(
    bookingId,
    { enabled: true }
  );
  const { payments, isLoading: paymentsLoading, refreshPayments } = useBookingPayments(bookingId);
  const {
    createPaymentIntent,
    paymentIntent,
    isCreatingIntent,
    error: paymentIntentError,
  } = usePaymentIntent(bookingId);
  const {
    processPayment,
    paymentResult,
    isProcessingPayment,
    error: processPaymentError,
  } = useProcessPayment(bookingId);

  const [initialized, setInitialized] = useState(false);
  const [intentData, setIntentData] = useState<PaymentIntentResponse | null>(null);
  const [cardError, setCardError] = useState<string | null>(null);
  const [paymentState, setPaymentState] = useState<PaymentState>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const paymentStrings = useMemo(() => {
    return ((dict as Record<string, any>)?.payment ?? {}) as Record<string, string>;
  }, [dict]);

  const headingText = paymentStrings.heading ?? 'Complete Your Payment';
  const bookingSummaryTitle = paymentStrings.summary ?? 'Booking Summary';
  const paymentHistoryTitle = paymentStrings.history ?? 'Payment History';
  const successMessageCopy =
    paymentStrings.successMessage ?? 'Payment successful! Your booking is now confirmed.';

  const outstandingAmount = useMemo(() => {
    if (!booking) return 0;
    const amount = Math.max(0, Number(booking.total_amount) - Number(booking.paid_amount));
    // Log for debugging
    console.log('Outstanding amount:', amount, {
      total: booking.total_amount,
      paid: booking.paid_amount,
    });
    return amount;
  }, [booking]);

  // Automatically create payment intent when booking is ready
  useEffect(() => {
    if (!booking || outstandingAmount <= 0 || initialized) {
      return;
    }

    let isMounted = true;
    setInitialized(true);

    (async () => {
      try {
        const result = await createPaymentIntent();
        if (isMounted) {
          setIntentData(result);
          setStatusMessage(null);
        }
      } catch (error: any) {
        console.error('Failed to create payment intent:', error);
        if (isMounted) {
          setStatusMessage(
            error?.response?.data?.message ||
              'Unable to initialize payment. Please refresh the page.'
          );
        }
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [booking, outstandingAmount, initialized, createPaymentIntent]);

  // Keep intent data in sync if SWR mutation returns cached value
  useEffect(() => {
    if (paymentIntent) {
      setIntentData(paymentIntent);
    }
  }, [paymentIntent]);

  const handleCardChange = useCallback((event: StripeCardElementChangeEvent) => {
    if (event.error) {
      setCardError(event.error.message || 'Invalid card details');
    } else {
      setCardError(null);
    }
  }, []);

  const handleReloadIntent = useCallback(async () => {
    try {
      const result = await createPaymentIntent();
      setIntentData(result);
      setStatusMessage('Payment session refreshed. You can try again.');
      setPaymentState('idle');
    } catch (error: any) {
      setStatusMessage(
        error?.response?.data?.message || 'Unable to refresh payment session. Try again later.'
      );
    }
  }, [createPaymentIntent]);

  const handleSubmit = useCallback(async () => {
    if (!stripe || !elements || !intentData?.clientSecret) {
      setCardError('Payment form is not ready yet.');
      return;
    }

    const card = elements.getElement(CardElement);
    if (!card) {
      setCardError('Card element not found.');
      return;
    }

    setPaymentState('processing');
    setCardError(null);
    setStatusMessage(null);

    try {
      const { error, paymentIntent: confirmedIntent } = await stripe.confirmCardPayment(
        intentData.clientSecret,
        {
          payment_method: {
            card,
            billing_details: {
              name: user ? `${user.first_name} ${user.last_name}` : 'Hotel Guest',
              email: user?.email || undefined,
            },
          },
        }
      );

      if (error) {
        console.error('Stripe confirmation error:', error);
        console.error('Error details:', {
          type: error.type,
          code: error.code,
          message: error.message,
          decline_code: error.decline_code,
          payment_intent: error.payment_intent,
        });
        
        // Provide more helpful error messages
        let errorMessage = error.message || 'Payment was declined.';
        
        if (error.decline_code) {
          switch (error.decline_code) {
            case 'insufficient_funds':
              errorMessage = 'Your card has insufficient funds.';
              break;
            case 'lost_card':
              errorMessage = 'Your card was reported as lost.';
              break;
            case 'stolen_card':
              errorMessage = 'Your card was reported as stolen.';
              break;
            case 'generic_decline':
              errorMessage = 'Your card was declined. Please try a different card.';
              break;
            default:
              errorMessage = `Payment declined: ${error.message || error.decline_code}`;
          }
        }
        
        setCardError(errorMessage);
        setPaymentState('error');
        return;
      }

      if (!confirmedIntent?.id) {
        setCardError('Payment confirmation failed. Please try again.');
        setPaymentState('error');
        return;
      }

      await processPayment({ paymentIntentId: confirmedIntent.id });
      await Promise.all([refresh(), refreshPayments()]);
      setPaymentState('success');
      setStatusMessage(successMessageCopy);
    } catch (error: any) {
      console.error('Payment processing error:', error);
      setCardError(
        error?.response?.data?.message ||
          error?.message ||
          'Something went wrong while processing your payment.'
      );
      setPaymentState('error');
    }
  }, [stripe, elements, intentData, user, processPayment, refresh, refreshPayments, successMessageCopy]);

  const isLoading =
    authLoading ||
    bookingLoading ||
    paymentsLoading ||
    isCreatingIntent ||
    (!initialized && !bookingError);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4" />
          <p className="text-gray-600">Preparing your payment...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    router.push(`/${locale}/login?next=/${locale}/payment/${bookingId}`);
    return null;
  }

  if (bookingError) {
    return (
      <div className="max-w-2xl mx-auto py-12 text-center">
        <h2 className="text-2xl font-semibold text-gray-900 mb-4">Booking Not Found</h2>
        <p className="text-gray-600 mb-6">
          We could not retrieve your booking details. Please verify the link or contact support.
        </p>
        <button
          className="px-4 py-2 bg-blue-600 text-white rounded-md"
          onClick={() => router.push(`/${locale}/bookings`)}
        >
          Back to My Bookings
        </button>
      </div>
    );
  }

  if (!booking) {
    return null;
  }

  if (booking.guest_id !== user?.id) {
    return (
      <div className="max-w-2xl mx-auto py-12 text-center">
        <h2 className="text-2xl font-semibold text-gray-900 mb-4">Access Restricted</h2>
        <p className="text-gray-600 mb-6">
          This payment link belongs to another guest. Please check your email for the correct link or
          contact support.
        </p>
        <button
          className="px-4 py-2 bg-blue-600 text-white rounded-md"
          onClick={() => router.push(`/${locale}/bookings`)}
        >
          Go to My Bookings
        </button>
      </div>
    );
  }

  if (outstandingAmount <= 0) {
    return (
      <div className="max-w-2xl mx-auto py-12 text-center">
        <h2 className="text-3xl font-semibold text-gray-900 mb-4">All Set!</h2>
        <p className="text-gray-600 mb-6">
          This booking is fully paid. Thank you for settling your stay with us.
        </p>
        <button
          className="px-4 py-2 bg-blue-600 text-white rounded-md"
          onClick={() => router.push(`/${locale}/bookings/${booking.id}`)}
        >
          View Booking Details
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <div className="grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 bg-white shadow rounded-lg p-6 border border-gray-100">
          <div className="mb-6">
            <h1 className="text-2xl font-semibold text-gray-900">{headingText}</h1>
            <p className="text-gray-600 mt-1">
              Booking #{booking.confirmation_code || booking.id.slice(0, 8)}
            </p>
          </div>

          {statusMessage && (
            <div
              className={`mb-4 rounded-md p-4 ${
                paymentState === 'success' ? 'bg-green-50 text-green-800' : 'bg-blue-50 text-blue-800'
              }`}
            >
              {statusMessage}
            </div>
          )}

          {cardError && (
            <div className="mb-4 rounded-md bg-red-50 p-4 text-sm text-red-700">
              {cardError}
            </div>
          )}

          {paymentIntentError && (
            <div className="mb-4 rounded-md bg-red-50 p-4 text-sm text-red-700">
              {paymentIntentError.message || 'Failed to initialize payment.'}
            </div>
          )}

          {processPaymentError && (
            <div className="mb-4 rounded-md bg-red-50 p-4 text-sm text-red-700">
              {processPaymentError.message || 'Failed to process payment.'}
            </div>
          )}

          <div className="space-y-4">
            <div className="border border-gray-200 rounded-md p-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Card Details
              </label>
              <div className="rounded-md border border-gray-300 px-3 py-2 bg-white">
                <CardElement
                  onChange={handleCardChange}
                  options={{
                    style: {
                      base: {
                        fontSize: '16px',
                        color: '#1f2937',
                        '::placeholder': {
                          color: '#9ca3af',
                        },
                      },
                      invalid: {
                        color: '#dc2626',
                      },
                    },
                  }}
                />
              </div>
            </div>

            <button
              type="button"
              disabled={isProcessingPayment || paymentState === 'success'}
              onClick={handleSubmit}
              className="w-full flex justify-center items-center px-4 py-3 text-base font-semibold text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isProcessingPayment ? 'Processing...' : `Pay ${formatter.format(outstandingAmount)}`}
            </button>

            {paymentState === 'error' && (
              <button
                type="button"
                onClick={handleReloadIntent}
                className="w-full px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
              >
                Try Again
              </button>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white shadow rounded-lg p-6 border border-gray-100">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">{bookingSummaryTitle}</h2>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-gray-600">Room</dt>
                <dd className="text-gray-900">
                  {booking.room?.room_number || booking.room_id.slice(0, 6)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-600">Check-in</dt>
                <dd className="text-gray-900">
                  {new Date(booking.check_in_date).toLocaleDateString()}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-600">Check-out</dt>
                <dd className="text-gray-900">
                  {new Date(booking.check_out_date).toLocaleDateString()}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-600">Guests</dt>
                <dd className="text-gray-900">{booking.guests}</dd>
              </div>
              <div className="flex justify-between border-t border-gray-100 pt-3">
                <dt className="text-gray-600">Total Amount</dt>
                <dd className="text-gray-900 font-medium">
                  {formatter.format(Number(booking.total_amount))}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-600">Paid</dt>
                <dd className="text-green-600 font-medium">
                  {formatter.format(Number(booking.paid_amount))}
                </dd>
              </div>
              <div className="flex justify-between border-t border-gray-100 pt-3">
                <dt className="text-gray-600 font-semibold">Due Now</dt>
                <dd className="text-blue-600 font-semibold">
                  {formatter.format(outstandingAmount)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="bg-white shadow rounded-lg p-6 border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900">{paymentHistoryTitle}</h2>
              <span className="text-sm text-gray-500">{payments.length} payments</span>
            </div>
            <div className="space-y-4 max-h-64 overflow-y-auto pr-2">
              {payments.length === 0 && (
                <p className="text-sm text-gray-500">No payments recorded yet.</p>
              )}
              {payments.map((payment) => (
                <div key={payment.id} className="border border-gray-100 rounded-md p-3">
                  <div className="flex justify-between text-sm font-medium text-gray-900">
                    <span>{formatter.format(payment.amount)}</span>
                    <span className="capitalize text-gray-500">{payment.status}</span>
                  </div>
                  <div className="mt-1 text-xs text-gray-500">
                    Paid on {payment.paid_at ? new Date(payment.paid_at).toLocaleString() : 'N/A'}
                  </div>
                  <div className="mt-1 text-xs text-gray-400 truncate">
                    Ref: {payment.transaction_id}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

