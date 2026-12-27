/* What any back-end for accounts and sync must do, whoever hosts it. The page talks only to
   this, so the host (Supabase, Cloudflare, anything else) is one file and can change.
   The shape follows docs/backend/ARCHITECTURE.md: sign-in by an emailed link, push the
   marks edited since the last sync, pull the ones the server saw after a cursor. */

/** A mark as it travels and as the server keeps it: one row of `marks`. */
export type WireMark = {
	id: string;
	kind: 'bookmark' | 'highlight' | 'note';
	/** {slug, c, vs} for Scripture, {work, page, at, name} for the library */
	target: Record<string, unknown>;
	hue: string | null;
	note: string | null;
	made: number;
	edited: number;
	/** set on a tombstone: when the mark was removed */
	deleted: number | null;
};

export type Account = { id: string; email: string | null };

export interface SyncBackend {
	readonly name: string;
	/** Email a sign-in link. With the pretend server, signs in at once. */
	sendLink(email: string): Promise<void>;
	/** Finish a sign-in from the address the emailed link opened, if it is one. True if it was. */
	takeLink(href: string): Promise<boolean>;
	/** Who is signed in on this device, or null. */
	account(): Promise<Account | null>;
	signOut(): Promise<void>;
	/** Store these; for each id the server keeps whichever copy has the later `edited`.
	 *  `refused` lists the ids it would not store because their edit time is more than a day
	 *  ahead of its clock: this device's clock is probably wrong. They are sent again next time.
	 *  null means the server can't say what it stored (an older push_marks that answers with a bare
	 *  count): then nothing counts as held until a pull brings it back. */
	push(rows: WireMark[]): Promise<{ refused: string[] | null }>;
	/** Rows the server saw after `cursor` (null: all), and the cursor to give next time.
	 *  With `rewind`, start a little before the cursor: a row written in a transaction that
	 *  finished late can carry an earlier time than rows already pulled, and would be missed.
	 *  Rows that come twice do no harm: merging is the same however often it is done. */
	pull(cursor: string | null, rewind?: boolean): Promise<{ rows: WireMark[]; cursor: string | null }>;
	/** Until when the signed-in reader is a supporter (an ISO time), or null. Set only by the payment webhook. */
	entitlement(): Promise<{ supporterUntil: string | null }>;
}

export class SyncError extends Error {
	readonly kind: 'signed-out' | 'network' | 'server' | 'refused';
	constructor(message: string, kind: SyncError['kind'] = 'server') { super(message); this.kind = kind; }
}
