import { apiClient } from '@/lib/fetcher';
import { API_ENDPOINTS } from '@/lib/constants';
import type {
  PaymentIntentResponse,
  ProcessPaymentResponse,
  PaymentListResponse,
  Payment,
} from '@/types/payment';

export const paymentService = {
  async createPaymentIntent(
    bookingId: string,
    payload?: { amount?: number; currency?: string }
  ): Promise<PaymentIntentResponse> {
    const response = await apiClient.post(
      API_ENDPOINTS.CREATE_PAYMENT_INTENT(bookingId),
      payload ?? {}
    );
    return response.data;
  },

  async processPayment(bookingId: string, paymentIntentId: string): Promise<ProcessPaymentResponse> {
    const response = await apiClient.post(API_ENDPOINTS.PROCESS_PAYMENT(bookingId), {
      payment_intent_id: paymentIntentId,
    });
    return response.data;
  },

  async getPaymentsByBooking(bookingId: string): Promise<PaymentListResponse> {
    const response = await apiClient.get(API_ENDPOINTS.BOOKING_PAYMENTS(bookingId));
    return response.data;
  },

  async getPayment(paymentId: string): Promise<{ payment: Payment }> {
    const response = await apiClient.get(API_ENDPOINTS.PAYMENT_DETAIL(paymentId));
    return response.data;
  },
};

