// @vitest-environment jsdom
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentProvider } from '@freecodecamp/shared/config/donation-settings';

import { LocalStorageThemes } from '../../redux/types';
import WalletsButton from './wallets-button';

type MockPaymentRequest = {
  canMakePayment: ReturnType<typeof vi.fn>;
  on: ReturnType<typeof vi.fn>;
  off: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
};

let mockStripe: {
  paymentRequest: ReturnType<typeof vi.fn>;
  confirmCardPayment: ReturnType<typeof vi.fn>;
} | null = null;

let mockPaymentRequest: MockPaymentRequest;
let paymentMethodHandler:
  | ((event: {
      payerEmail: string;
      payerName: string;
      paymentMethod: { id: string };
      complete: (status: string) => void;
    }) => Promise<void>)
  | undefined;

type MockPaymentMethodHandler = NonNullable<typeof paymentMethodHandler>;

const { mockCreateStripePaymentIntent } = vi.hoisted(() => ({
  mockCreateStripePaymentIntent: vi.fn()
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key
  })
}));

vi.mock('../../utils/ajax', () => ({
  createStripePaymentIntent: mockCreateStripePaymentIntent
}));

vi.mock('@stripe/react-stripe-js', () => ({
  ElementsConsumer: ({
    children
  }: {
    children: (arg: { stripe: typeof mockStripe }) => React.ReactNode;
  }) => children({ stripe: mockStripe }),
  PaymentRequestButtonElement: ({
    onReady
  }: {
    onReady?: () => void;
  }) => {
    onReady?.();
    return <div data-testid='payment-request-button' />;
  }
}));

const defaultProps = {
  label: 'Donate $5',
  amount: 500,
  theme: LocalStorageThemes.Light,
  duration: 'month' as const,
  postPayment: vi.fn(),
  onDonationStateChange: vi.fn(),
  handlePaymentButtonLoad: vi.fn()
};

describe('WalletsButton', () => {
  beforeEach(() => {
    paymentMethodHandler = undefined;

    mockPaymentRequest = {
      canMakePayment: vi.fn().mockResolvedValue({ googlePay: true }),
      on: vi.fn((eventType: string, handler: MockPaymentMethodHandler) => {
        if (eventType === 'paymentmethod' && handler) {
          paymentMethodHandler = handler;
        }

        return mockPaymentRequest;
      }),
      off: vi.fn(() => mockPaymentRequest),
      update: vi.fn()
    };

    mockStripe = {
      paymentRequest: vi.fn(() => mockPaymentRequest),
      confirmCardPayment: vi.fn().mockResolvedValue({
        paymentIntent: { status: 'succeeded' }
      })
    };

    mockCreateStripePaymentIntent.mockResolvedValue({
      response: {} as Response,
      data: {
        clientSecret: 'secret',
        subscriptionId: 'sub_123'
      }
    });
  });

  it('reuses the existing payment request and updates the total when the amount changes', async () => {
    const { rerender, unmount } = render(<WalletsButton {...defaultProps} />);

    await screen.findByTestId('payment-request-button');

    expect(mockStripe?.paymentRequest).toHaveBeenCalledTimes(1);
    expect(mockPaymentRequest.update).toHaveBeenCalledWith({
      total: {
        label: 'Donate $5',
        amount: 500
      }
    });

    mockPaymentRequest.update.mockClear();

    rerender(
      <WalletsButton {...defaultProps} amount={1500} label='Donate $15' />
    );

    await waitFor(() => {
      expect(mockPaymentRequest.update).toHaveBeenCalledWith({
        total: {
          label: 'Donate $15',
          amount: 1500
        }
      });
    });

    expect(mockStripe?.paymentRequest).toHaveBeenCalledTimes(1);
    expect(mockPaymentRequest.off).toHaveBeenCalledWith(
      'paymentmethod',
      expect.any(Function)
    );

    unmount();

    expect(mockPaymentRequest.off).toHaveBeenCalledWith(
      'paymentmethod',
      expect.any(Function)
    );
  });

  it('uses the latest donation values when handling wallet payments', async () => {
    const postPayment = vi.fn();
    const { rerender } = render(
      <WalletsButton {...defaultProps} postPayment={postPayment} />
    );

    await waitFor(() => {
      expect(paymentMethodHandler).toBeDefined();
    });

    rerender(
      <WalletsButton
        {...defaultProps}
        postPayment={postPayment}
        amount={1500}
        label='Donate $15'
        duration='year'
      />
    );

    await waitFor(() => {
      expect(mockPaymentRequest.update).toHaveBeenCalledWith({
        total: {
          label: 'Donate $15',
          amount: 1500
        }
      });
    });

    if (!paymentMethodHandler) {
      throw new Error('Expected payment method handler to be registered');
    }

    const complete = vi.fn();

    await paymentMethodHandler({
      payerEmail: 'camper@example.com',
      payerName: 'Camper',
      paymentMethod: { id: 'pm_123' },
      complete
    });

    expect(mockCreateStripePaymentIntent).toHaveBeenCalledWith({
      email: 'camper@example.com',
      name: 'Camper',
      amount: 1500,
      duration: 'year'
    });
    expect(mockStripe?.confirmCardPayment).toHaveBeenCalledWith(
      'secret',
      { payment_method: 'pm_123' },
      { handleActions: false }
    );
    expect(postPayment).toHaveBeenCalledWith({
      paymentProvider: PaymentProvider.Stripe,
      paymentMethodId: 'pm_123',
      payerEmail: 'camper@example.com',
      payerName: 'Camper',
      subscriptionId: 'sub_123'
    });
    expect(complete).toHaveBeenCalledWith('success');
  });
});
