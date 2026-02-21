// -------------------------------------------------
// Session State - In-session values for the playable ad
// -------------------------------------------------

/** True after the user has opened the store from a store-link card (so we don't open again). */
let storeOpenedFromCard = false;

/**
 * Whether the store has already been opened from a card this session.
 * Used so the player can keep playing after returning from the store.
 * @returns {boolean}
 */
export function hasOpenedStoreFromCard() {
    return storeOpenedFromCard;
}

/**
 * Mark that the store was opened from a card (e.g. first tap on Archer).
 * Subsequent taps on store-link cards will then play the card instead of opening the store.
 */
export function setOpenedStoreFromCard() {
    storeOpenedFromCard = true;
}
