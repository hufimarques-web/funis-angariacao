import { WHATSAPP } from "@/lib/content";

// Botão flutuante de WhatsApp, visível em todo o funil.
const MSG = "Olá! Queria saber mais sobre vender a minha casa com a Qamar.";

export default function WhatsAppButton() {
  const href = `${WHATSAPP.href}?text=${encodeURIComponent(MSG)}`;
  return (
    <a className="wa-sticky" href={href} target="_blank" rel="noopener noreferrer" aria-label="Falar connosco no WhatsApp">
      <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true" fill="currentColor">
        <path d="M16 .4C7.4.4.5 7.3.5 15.9c0 2.8.7 5.4 2 7.8L.4 31.6l8.1-2.1c2.3 1.3 4.9 2 7.5 2h.1c8.6 0 15.5-6.9 15.5-15.5C31.6 7.3 24.6.4 16 .4Zm0 28.4h-.1c-2.4 0-4.7-.6-6.7-1.8l-.5-.3-4.8 1.3 1.3-4.7-.3-.5c-1.3-2.1-2-4.5-2-7C2.9 8.9 8.8 3 16 3c3.5 0 6.8 1.4 9.3 3.8 2.5 2.5 3.8 5.8 3.8 9.3 0 7.2-5.9 12.7-13.1 12.7Zm7.2-9.5c-.4-.2-2.3-1.1-2.7-1.3-.4-.1-.6-.2-.9.2-.3.4-1 1.3-1.2 1.5-.2.2-.4.3-.8.1-.4-.2-1.7-.6-3.2-2-1.2-1-2-2.4-2.2-2.8-.2-.4 0-.6.2-.8.2-.2.4-.4.6-.7.2-.2.3-.4.4-.7.1-.3 0-.5 0-.7-.1-.2-.9-2.1-1.2-2.9-.3-.8-.6-.7-.9-.7h-.8c-.3 0-.7.1-1 .5-.4.4-1.4 1.3-1.4 3.3s1.4 3.8 1.6 4.1c.2.3 2.8 4.3 6.8 6 1 .4 1.7.7 2.3.9 1 .3 1.8.2 2.5.1.8-.1 2.3-.9 2.6-1.9.3-.9.3-1.7.2-1.9-.1-.1-.3-.2-.7-.4Z"/>
      </svg>
    </a>
  );
}
