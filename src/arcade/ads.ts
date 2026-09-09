import { FLAGS } from "./config";
import { AD_SLOTS } from "./registry";
import type { AdPlacement, AdSlotDef } from "./types";

export type AdRenderModel = AdSlotDef & {
  enabled: boolean;
  placeholder: string;
};

/**
 * AdService owns every ad unit. Games never import a network snippet.
 * Until monetization is enabled, every slot is a labeled placeholder.
 */
export const AdService = {
  enabled(): boolean {
    return FLAGS.monetizationEnabled;
  },

  slots(placement?: AdPlacement): AdRenderModel[] {
    const source = placement
      ? AD_SLOTS.filter((s) => s.placement === placement)
      : AD_SLOTS;
    return source.map((slot) => ({
      ...slot,
      enabled: FLAGS.monetizationEnabled,
      placeholder: slot.label,
    }));
  },

  slot(id: string): AdRenderModel | undefined {
    return this.slots().find((s) => s.id === id);
  },
};
