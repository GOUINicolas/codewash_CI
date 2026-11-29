import { useState } from 'react';

/**
 * True once `isOpen` has been true at least once (DEBT-016).
 * Drawers are mounted on first open instead of at startup, so their images
 * (themes, badges, achievements...) are not loaded before they are needed.
 * They stay mounted afterwards so the slide-out animation keeps working.
 */
export const useLazyMount = (isOpen) => {
    const [hasOpened, setHasOpened] = useState(isOpen);
    if (isOpen && !hasOpened) setHasOpened(true);
    return hasOpened || isOpen;
};
