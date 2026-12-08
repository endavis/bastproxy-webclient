import type { MenuItem } from "../menu/items";
import { groupByPackage, type PluginState } from "./plugins";

/**
 * The items of the Plugins menu: one group per package, each listing its plugins. Choosing a
 * plugin calls `open` with its id. Before the first snapshot there is a waiting item, and with
 * no plugins loaded a note, both disabled.
 */
export function pluginMenuItems(state: PluginState | null, open: (id: string) => void): MenuItem[] {
  if (state === null) {
    return [{ label: "Waiting for plugins...", select: () => undefined, disabled: true }];
  }
  if (state.plugins.length === 0) {
    return [{ label: "No plugins loaded", select: () => undefined, disabled: true }];
  }
  return groupByPackage(state.plugins).map((group) => ({
    label: group.package === "" ? "Other" : group.package,
    items: group.plugins.map((plugin) => ({
      label: plugin.name,
      ...(plugin.purpose === "" ? {} : { hint: plugin.purpose }),
      select: () => {
        open(plugin.id);
      },
    })),
  }));
}
