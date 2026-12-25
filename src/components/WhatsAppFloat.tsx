import { MessageCircle } from 'lucide-react';
import { STORE_WHATSAPP_NUMBER } from '../types';
import { buildWhatsappLink } from '../lib/utils';

export function WhatsAppFloat() {
  const href = buildWhatsappLink(
    `Assalam-o-Alaikum SAHULATMART.pk! I would like help with a product or order.`
  );

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Chat on WhatsApp ${STORE_WHATSAPP_NUMBER}`}
      className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 bg-[#0F5132] text-white px-4 py-3 rounded-full shadow-lg hover:bg-[#0B3E26] transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5132] whitespace-nowrap"
    >
      <MessageCircle className="w-4 h-4 shrink-0" />
      <span className="text-sm font-medium hidden sm:inline">WhatsApp Support</span>
    </a>
  );
}
