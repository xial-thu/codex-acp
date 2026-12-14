import type {
    ClientCapabilities,
    SessionCapabilities,
} from "@agentclientprotocol/sdk/unstable";
import {
    AIR_NATIVE_SUBAGENT_SESSIONS_KEY,
    clientSupportsAirCapability,
    isAirClient,
} from "../AirExtension";
import type * as acpV2 from "@agentclientprotocol/sdk/experimental/v2/unstable";

/** AIR's private contract, retained independently of standard subagent sessions. */
export type SubagentSessionCapabilities = {
    cancel?: boolean;
    close?: boolean;
    _meta?: Record<string, unknown> | null;
};

export type SubagentSpawnedUpdate = {
    sessionUpdate: "subagent_spawned";
    subagentSessionId: string;
    name: string;
    task: string;
    capabilities: SubagentSessionCapabilities;
    _meta?: Record<string, unknown> | null;
};

export type SubagentState = "completed" | "failed" | "cancelled" | "disconnected";

export type SubagentStateUpdate = {
    sessionUpdate: "subagent_state_update";
    subagentSessionId: string;
    state: SubagentState;
    _meta?: Record<string, unknown> | null;
};

export type SubagentAwareSessionCapabilities = SessionCapabilities & {
    subagents?: Record<string, never>;
};

export type StandardSubagentUpdate = Omit<acpV2.SubagentUpdate, "capabilities"> & {
    sessionUpdate: "subagent_update";
    capabilities?: Pick<acpV2.SubagentSessionCapabilities, "cancel">;
};

export type SubagentProtocol = "hidden" | "air" | "standard";

export function subagentProtocol(
    capabilities?: ClientCapabilities | null,
    version: 1 | 2 = 1,
): SubagentProtocol {
    if (version === 2) return "standard";
    const subagents = capabilities?.subagents;
    const standard = typeof subagents === "object" && subagents !== null && !Array.isArray(subagents);
    const air = isAirClient(capabilities);
    // The AIR bridge stays available, but only as an explicit opt-in. An AIR client that
    // asks for subagents without `nativeSubagentSessions` gets the standard contract: the
    // platform client needs child sessions and not the private AIR updates.
    if (clientSupportsAirCapability(capabilities, AIR_NATIVE_SUBAGENT_SESSIONS_KEY)) return "air";
    if (air && !standard) return "hidden";
    return standard ? "standard" : "hidden";
}
