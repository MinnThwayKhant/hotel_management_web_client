import { Suspense } from 'react';
import { getDictionary } from '@/lib/dictionaries';
import type { Locale } from '@/lib/constants';
import PaymentClient from './PaymentClient';

interface PaymentPageProps {
  params: Promise<{ locale: Locale; bookingId: string }>;
}

export default async function PaymentPage({ params }: PaymentPageProps) {
  const { locale, bookingId } = await params;
  const dict = await getDictionary(locale);

  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4" />
            <p className="text-gray-600">Loading payment...</p>
          </div>
        </div>
      }
    >
      <PaymentClient locale={locale} bookingId={bookingId} dict={dict} />
    </Suspense>
  );
}

