import useSWR from 'swr';
import useSWRMutation from 'swr/mutation';
import { fetcher } from '@/lib/fetcher';
import { API_ENDPOINTS } from '@/lib/constants';
import { paymentService } from '@/services/paymentService';
import type {
  PaymentListResponse,
  PaymentIntentResponse,
  ProcessPaymentResponse,
} from '@/types/payment';

export function usePaymentIntent(bookingId?: string) {
  const { trigger, data, error, isMutating } = useSWRMutation(
    bookingId ? API_ENDPOINTS.CREATE_PAYMENT_INTENT(bookingId) : null,
    async (_url: string, { arg }: { arg?: { amount?: number; currency?: string } }) => {
      if (!bookingId) {
        throw new Error('Booking ID is required to create a payment intent');
      }
      return paymentService.createPaymentIntent(bookingId, arg);
    }
  );

  return {
    createPaymentIntent: trigger,
    paymentIntent: data as PaymentIntentResponse | undefined,
    isCreatingIntent: isMutating,
    error,
  };
}

export function useProcessPayment(bookingId?: string) {
  const { trigger, data, error, isMutating } = useSWRMutation(
    bookingId ? API_ENDPOINTS.PROCESS_PAYMENT(bookingId) : null,
    async (_url: string, { arg }: { arg: { paymentIntentId: string } }) => {
      if (!bookingId) {
        throw new Error('Booking ID is required to process payment');
      }
      return paymentService.processPayment(bookingId, arg.paymentIntentId);
    }
  );

  return {
    processPayment: trigger,
    paymentResult: data as ProcessPaymentResponse | undefined,
    isProcessingPayment: isMutating,
    error,
  };
}

export function useBookingPayments(bookingId?: string) {
  const { data, error, isLoading, mutate } = useSWR<PaymentListResponse>(
    bookingId ? API_ENDPOINTS.BOOKING_PAYMENTS(bookingId) : null,
    fetcher
  );

  return {
    payments: data?.payments || [],
    isLoading,
    error,
    refreshPayments: mutate,
  };
}

