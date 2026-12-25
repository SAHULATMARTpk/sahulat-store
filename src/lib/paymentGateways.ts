import { WhatsappApiStatus } from '../types';

export type PaymentMethod = 'cod' | 'bank_transfer' | 'jazzcash' | 'easypaisa';
export type PaymentStatus = 'cod_pending' | 'awaiting_verification' | 'unpaid';

export interface PaymentGatewayInfo {
  id: PaymentMethod;
  label: string;
  availableForCheckout: boolean;
  status: 'active' | 'manual_verification' | 'not_connected';
  note: string;
  requiredServerEnvVars: string[];
}

/**
 * Honest payment gateway registry.
 * Gateway secret keys (merchant passwords, integrity salts, hash keys)
 * must ONLY live in server-side environment variables — never in VITE_* client code.
 */
export function getPaymentGatewayRegistry(
  jazzcashStatus: WhatsappApiStatus = 'disconnected',
  easypaisaStatus: WhatsappApiStatus = 'disconnected'
): PaymentGatewayInfo[] {
  return [
    {
      id: 'cod',
      label: 'Cash on Delivery',
      availableForCheckout: true,
      status: 'active',
      note: 'Pay cash when your parcel arrives.',
      requiredServerEnvVars: [],
    },
    {
      id: 'bank_transfer',
      label: 'Bank Transfer (Manual)',
      availableForCheckout: true,
      status: 'manual_verification',
      note: 'Order is held as awaiting verification until our team confirms your transfer receipt on WhatsApp.',
      requiredServerEnvVars: [],
    },
    {
      id: 'jazzcash',
      label: 'JazzCash',
      availableForCheckout: false,
      status: jazzcashStatus === 'configured' ? 'manual_verification' : 'not_connected',
      note: 'Online JazzCash checkout is not connected yet. Configure approved merchant credentials on a server endpoint before enabling.',
      requiredServerEnvVars: ['JAZZCASH_MERCHANT_ID', 'JAZZCASH_PASSWORD', 'JAZZCASH_INTEGRITY_SALT'],
    },
    {
      id: 'easypaisa',
      label: 'Easypaisa',
      availableForCheckout: false,
      status: easypaisaStatus === 'configured' ? 'manual_verification' : 'not_connected',
      note: 'Online Easypaisa checkout is not connected yet. Configure approved merchant credentials on a server endpoint before enabling.',
      requiredServerEnvVars: ['EASYPAISA_STORE_ID', 'EASYPAISA_HASH_KEY'],
    },
  ];
}
