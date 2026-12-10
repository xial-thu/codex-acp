import type {PluginListResponse} from "../app-server/v2";

/** ACP v1 methods. The app-server calls are plugin/list, plugin/install, plugin/uninstall. */
export const VIBE_PLUGIN_LIST_METHOD = "_vibe/plugin/list";
export const VIBE_PLUGIN_ADD_METHOD = "_vibe/plugin/add";
export const VIBE_PLUGIN_REMOVE_METHOD = "_vibe/plugin/remove";

export type VibePlugin = {
    name: string;
    description: string;
    installed: boolean;
    marketplace: string;
};

/** The catalog entry the install call needs. `marketplacePath` stays inside the adapter. */
export type VibePluginInstallTarget = {
    pluginName: string;
    marketplacePath: string;
};

export function vibePlugins(listed: PluginListResponse | null | undefined): VibePlugin[] {
    const plugins: VibePlugin[] = [];
    for (const market of listed?.marketplaces ?? []) {
        for (const plugin of market.plugins ?? []) {
            if (!plugin?.name) continue;
            const face = plugin.interface;
            plugins.push({
                name: plugin.name,
                description: face?.shortDescription ?? face?.displayName ?? "",
                installed: plugin.installed === true,
                marketplace: market.name ?? "",
            });
        }
    }
    return plugins;
}

export function vibePluginInstallTarget(
    listed: PluginListResponse | null | undefined,
    name: string,
): VibePluginInstallTarget | null {
    for (const market of listed?.marketplaces ?? []) {
        if (!market.path) continue;
        for (const plugin of market.plugins ?? []) {
            if (plugin?.name === name) {
                return {pluginName: plugin.name, marketplacePath: market.path};
            }
        }
    }
    return null;
}

export function vibePluginId(
    listed: PluginListResponse | null | undefined,
    name: string,
): string | null {
    for (const market of listed?.marketplaces ?? []) {
        for (const plugin of market.plugins ?? []) {
            if (plugin?.name === name && plugin.id) return plugin.id;
        }
    }
    return null;
}
