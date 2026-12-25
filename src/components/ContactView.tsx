import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin, MessageCircle } from 'lucide-react';
import {
  ContactMessage,
  STORE_ADDRESS,
  STORE_NAME,
  STORE_WHATSAPP_NUMBER,
  StoreSettings,
} from '../types';
import { submitContactInquiry } from '../lib/storeService';
import { buildWhatsappLink } from '../lib/utils';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || '';

interface ResolvedPlace {
  lat: number;
  lng: number;
  displayName: string;
  formattedAddress: string;
}

function MultanStoreMapContent({ queryText }: { queryText: string }) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const [resolved, setResolved] = useState<ResolvedPlace | null>(null);
  const [infoOpen, setInfoOpen] = useState(true);
  const [mapError, setMapError] = useState('');
  const [markerRef, marker] = useAdvancedMarkerRef();
  const lastKeyRef = useRef('');
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (!placesLib || !queryText) return;
    if (lastKeyRef.current === queryText || inFlightRef.current) return;

    let cancelled = false;
    inFlightRef.current = true;
    setMapError('');

    const run = async () => {
      try {
        const result = await placesLib.Place.searchByText({
          textQuery: queryText,
          fields: ['displayName', 'location', 'formattedAddress'],
          maxResultCount: 1,
        });
        if (cancelled) return;
        lastKeyRef.current = queryText;
        const first = result.places?.[0];
        const loc = first?.location;
        if (loc) {
          const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
          const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
          setResolved({
            lat,
            lng,
            displayName: first.displayName || STORE_NAME,
            formattedAddress: first.formattedAddress || STORE_ADDRESS,
          });
          if (map) {
            map.setCenter({ lat, lng });
            map.setZoom(15);
          }
        }
      } catch (err) {
        if (cancelled) return;
        lastKeyRef.current = queryText;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.includes('OVER_QUERY_LIMIT')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setMapError('Unable to pin the live address right now. Use the directions link below.');
      } finally {
        inFlightRef.current = false;
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [placesLib, queryText, map]);

  return (
    <>
      {resolved && (
        <>
          <AdvancedMarker
            ref={markerRef}
            position={{ lat: resolved.lat, lng: resolved.lng }}
            title={`${STORE_NAME} — ${resolved.formattedAddress}`}
            onClick={() => setInfoOpen(true)}
          >
            <Pin background="#0F5132" borderColor="#0B3E26" glyphColor="#FFFFFF" />
          </AdvancedMarker>
          {infoOpen && marker && (
            <InfoWindow
              anchor={marker}
              maxWidth={240}
              onCloseClick={() => setInfoOpen(false)}
            >
              <div className="p-1 text-xs text-[#18181B]">
                <p className="font-semibold">{STORE_NAME}</p>
                <p className="text-[#63605A] mt-0.5">{resolved.formattedAddress}</p>
              </div>
            </InfoWindow>
          )}
        </>
      )}
      {mapError && (
        <div className="absolute bottom-3 left-3 right-3 bg-white/95 border border-[#E5E3DE] rounded-lg px-3 py-2 text-xs text-[#63605A]">
          {mapError}
        </div>
      )}
    </>
  );
}

interface ContactViewProps {
  settings: StoreSettings;
}

export function ContactView({ settings }: ContactViewProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [topic, setTopic] = useState<ContactMessage['topic']>('general');
  const [orderNumber, setOrderNumber] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const addressQuery = settings.address || STORE_ADDRESS;
  const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${STORE_NAME}, ${addressQuery}`
  )}`;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback('');
    setErrorMsg('');
    if (name.trim().length < 2 || phone.trim().length < 5 || message.trim().length < 5) {
      setErrorMsg('Please complete your name, phone number, and message.');
      return;
    }
    setSending(true);
    try {
      await submitContactInquiry({ name, email, phone, topic, orderNumber, message });
      setFeedback('Message received. Our Multan store team will respond promptly.');
      setName('');
      setEmail('');
      setPhone('');
      setOrderNumber('');
      setMessage('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send message right now.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-12">
      <div className="max-w-2xl space-y-2">
        <p className="text-xs font-medium text-[#63605A]">Store location &amp; customer support</p>
        <h1 className="font-display text-3xl md:text-4xl text-[#18181B]">
          Contact {settings.storeName}
        </h1>
        <p className="text-sm text-[#63605A] leading-relaxed">
          Reach our Multan team for order support, product enquiries, rewards verification, or complaint handling.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Store Details + Hours */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#E5E3DE] rounded-xl p-6 space-y-5">
            <div>
              <p className="text-xs text-[#63605A]">Store address</p>
              <p className="text-sm font-medium text-[#18181B] mt-1 leading-relaxed flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#0F5132] shrink-0 mt-0.5" />
                <span>{settings.address}</span>
              </p>
            </div>

            <div className="pt-4 border-t border-[#E5E3DE] flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-[#63605A]">Official WhatsApp</p>
                <p className="font-mono text-sm font-medium text-[#18181B] mt-0.5 tabular-nums">
                  {settings.whatsappNumber || STORE_WHATSAPP_NUMBER}
                </p>
              </div>
              <a
                href={buildWhatsappLink(
                  'Assalam-o-Alaikum SAHULATMART.pk! I am reaching out from the Contact Us page.'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#0F5132] text-white rounded-lg hover:bg-[#0B3E26] whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Chat on WhatsApp
              </a>
            </div>

            <div className="pt-4 border-t border-[#E5E3DE]">
              <p className="text-xs font-medium text-[#18181B] mb-3">Business hours</p>
              <div className="space-y-1.5 text-xs tabular-nums">
                {settings.businessHours.map((row) => (
                  <div key={row.day} className="flex justify-between">
                    <span className="text-[#63605A]">{row.day}</span>
                    <span className="font-mono text-[#18181B]">
                      {row.closed ? 'Closed' : `${row.open} – ${row.close}`}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-[#E5E3DE] text-xs text-[#63605A] leading-relaxed">
              WhatsApp Business API notifications:{' '}
              {settings.whatsappApiStatus === 'configured'
                ? `Active via ${settings.whatsappApiProvider}.`
                : 'Not yet active. Direct chat links above work immediately; automated order notifications activate only once an approved WhatsApp Business API provider is connected.'}
            </div>
          </div>
        </div>

        {/* Contact Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-[#E5E3DE] rounded-xl p-6 md:p-8 space-y-4"
        >
          <h2 className="font-display text-2xl text-[#18181B]">Send a Message</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs text-[#63605A]">Your name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2.5 bg-[#F9F8F6] focus:bg-white"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[#63605A]">Phone / WhatsApp</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="03001234567"
                required
                className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2.5 bg-[#F9F8F6] focus:bg-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs text-[#63605A]">Email (optional)</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2.5 bg-[#F9F8F6] focus:bg-white"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[#63605A]">Topic</span>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value as ContactMessage['topic'])}
                className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2.5 bg-[#F9F8F6] focus:bg-white"
              >
                <option value="general">General Enquiry</option>
                <option value="order_support">Order Support</option>
                <option value="complaint">Complaint Handling</option>
                <option value="rewards">Rewards &amp; Vouchers</option>
                <option value="wholesale">Bulk / Wholesale</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs text-[#63605A]">Order number (optional)</span>
            <input
              type="text"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="SM-12345"
              className="w-full text-sm font-mono border border-[#E5E3DE] rounded-lg px-3 py-2.5 bg-[#F9F8F6] focus:bg-white"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-[#63605A]">Message</span>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
              maxLength={1500}
              required
              placeholder="How can we help you today?"
              className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2.5 bg-[#F9F8F6] focus:bg-white"
            />
          </label>

          {errorMsg && <p className="text-xs text-red-700">{errorMsg}</p>}
          {feedback && (
            <div className="p-3 bg-[#ECF5F0] border border-[#C6DFD1] rounded-lg text-xs text-[#0F5132]">
              {feedback}
            </div>
          )}

          <button
            type="submit"
            disabled={sending}
            className="px-5 py-2.5 text-sm font-medium bg-[#18181B] text-white rounded-lg hover:bg-[#27272A] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            {sending ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      </div>

      {/* Google Maps Location Section */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl text-[#18181B]">Find Us in Multan</h2>
            <p className="text-xs text-[#63605A] mt-0.5">{addressQuery}</p>
          </div>
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F5132] hover:underline whitespace-nowrap"
          >
            Open in Google Maps
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="relative h-[400px] w-full rounded-xl overflow-hidden border border-[#E5E3DE] bg-[#ECEAE4]">
          {MAPS_API_KEY ? (
            <APIProvider apiKey={MAPS_API_KEY} libraries={['places', 'marker']} language="en" region="PK">
              <GoogleMap
                mapId="DEMO_MAP_ID"
                defaultCenter={{ lat: 30.1575, lng: 71.5249 }}
                defaultZoom={12}
                gestureHandling="cooperative"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                className="w-full h-full"
              >
                <MultanStoreMapContent queryText={addressQuery} />
              </GoogleMap>
            </APIProvider>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-2">
              <MapPin className="w-6 h-6 text-[#0F5132]" />
              <p className="text-sm font-medium text-[#18181B]">{settings.storeName}</p>
              <p className="text-xs text-[#63605A]">{addressQuery}</p>
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#0F5132] text-white rounded-lg hover:bg-[#0B3E26]"
              >
                Open directions
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
