import type { Booking } from './booking';

export type PaymentMethod = 'cash' | 'card' | 'online' | 'bank_transfer';
export type PaymentStatus = 'pending' | 'completed' | 'failed' | 'refunded';

export interface Payment {
  id: string;
  booking_id: string;
  user_id?: string;
  amount: number;
  payment_method: PaymentMethod;
  status: PaymentStatus;
  transaction_id: string;
  payment_reference?: string;
  paid_at?: string;
  metadata?: Record<string, any>;
  created_at?: string;
}

export interface PaymentIntentResponse {
  paymentIntentId: string;
  clientSecret: string;
  amount: number;
}

export interface ProcessPaymentResponse {
  message: string;
  payment: Payment;
  booking: Booking;
}

export interface PaymentListResponse {
  message: string;
  payments: Payment[];
}

