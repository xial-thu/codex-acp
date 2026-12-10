import {describe, expect, it} from "vitest";
import {vibePluginId, vibePluginInstallTarget, vibePlugins} from "../vibe/plugins";
import type {PluginListResponse} from "../app-server/v2";

const listed = {
    marketplaces: [{
        name: "openai-api-curated",
        path: "/codex_data/instance/.tmp/plugins/.agents/plugins/api_marketplace.json",
        interface: null,
        plugins: [{
            id: "game-studio@openai-api-curated",
            name: "game-studio",
            installed: false,
            enabled: false,
            interface: {shortDescription: "Make a game", displayName: "Game Studio"},
        }],
    }],
    marketplaceLoadErrors: [],
    featuredPluginIds: [],
} as unknown as PluginListResponse;

describe("vibe plugin catalog", () => {
    it("drops the sandbox path and keeps the marketplace name", () => {
        expect(vibePlugins(listed)).toEqual([{
            name: "game-studio",
            description: "Make a game",
            installed: false,
            marketplace: "openai-api-curated",
        }]);
    });

    it("finds the install target from the local marketplace file", () => {
        expect(vibePluginInstallTarget(listed, "game-studio")).toEqual({
            pluginName: "game-studio",
            marketplacePath: "/codex_data/instance/.tmp/plugins/.agents/plugins/api_marketplace.json",
        });
        expect(vibePluginInstallTarget(listed, "missing")).toBeNull();
    });

    it("uses the catalog id for uninstall", () => {
        expect(vibePluginId(listed, "game-studio")).toBe("game-studio@openai-api-curated");
    });
});
