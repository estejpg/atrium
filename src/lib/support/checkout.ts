/* Where "Become a supporter" goes: the Stripe Payment Link, with the reader's account id as
   client_reference_id so the webhook knows whose account to mark, and their email filled in.
   No server is needed to start a payment, and Atrium never sees a card. */
import { isTestLink } from '../flags.ts';

const REF = /^[A-Za-z0-9_-]{1,200}$/;

export function checkoutUrl(link: string, who: { id: string; email: string | null } | null): string | null {
	if (!isTestLink(link)) return null;
	const u = new URL(link.trim());
	if (who && REF.test(who.id)) u.searchParams.set('client_reference_id', who.id);
	if (who?.email) u.searchParams.set('prefilled_email', who.email);
	return u.toString();
}

/** Whether a supporter date is still in the future. */
export const supporting = (until: string | null | undefined, now = Date.now()) => !!until && Date.parse(until) > now;
