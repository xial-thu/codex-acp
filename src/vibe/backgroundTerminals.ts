import type {UpdateSessionEvent} from "../ACPSessionConnection";
import type {ServerNotification} from "../app-server";
import type {ThreadBackgroundTerminal} from "../async-tasks/BackgroundTerminalApi";

/** ACP v1 method. v2 clients stop one terminal with `terminal/cancel`. */
export const VIBE_TERMINAL_TERMINATE_METHOD = "_vibe/terminal/terminate";

export type VibeBackgroundTerminal = {
    itemId: string;
    processId: string;
    command: string;
    cwd: string;
};

/**
 * Terminals to show the client. `turnItems` is the item ids open on the interrupted turn;
 * `null` means every listed terminal, which is what a reloaded session needs.
 */
export function vibeBackgroundTerminals(
    data: readonly ThreadBackgroundTerminal[] | null | undefined,
    turnItems: ReadonlySet<string> | null,
): VibeBackgroundTerminal[] {
    const all: ThreadBackgroundTerminal[] = [];
    for (const terminal of data ?? []) {
        if (terminal?.processId) all.push(terminal);
    }
    const alive = turnItems ? all.filter(terminal => turnItems.has(terminal.itemId)) : all;
    return alive.map(terminal => ({
        itemId: terminal.itemId,
        processId: terminal.processId,
        command: typeof terminal.command === "string" ? terminal.command.slice(0, 500) : "",
        cwd: typeof terminal.cwd === "string" ? terminal.cwd : "",
    }));
}

/** A `tool_call_update` carrying the list. v1 has no `state_update.background`. */
export function vibeBackgroundTerminalUpdate(terminals: readonly VibeBackgroundTerminal[]): UpdateSessionEvent {
    const first = terminals[0];
    if (!first) throw new Error("background terminal update requires a terminal");
    return {
        sessionUpdate: "tool_call_update",
        toolCallId: first.itemId,
        _meta: {vibe: {background_terminal: {count: terminals.length, terminals}}},
    } as UpdateSessionEvent;
}

/**
 * `count: 0` clears the client's list. Without an item id the update is a notice: a
 * `tool_call_update` with no toolCallId is rejected by the schema.
 */
export function vibeBackgroundTerminalClearedUpdate(itemId: string | null): UpdateSessionEvent {
    const payload = {vibe: {background_terminal: {count: 0, terminals: [] as VibeBackgroundTerminal[], clearedItemId: itemId ?? null}}};
    if (itemId) {
        return {sessionUpdate: "tool_call_update", toolCallId: itemId, _meta: payload} as UpdateSessionEvent;
    }
    return {
        sessionUpdate: "notice",
        severity: "info",
        title: "后台命令",
        description: "已终止，这一轮遗留的命令不会继续运行",
        _meta: payload,
    } as UpdateSessionEvent;
}

/** The command execution that just finished, when this notification is one. */
export function completedCommandExecution(event: ServerNotification): {threadId: string; itemId: string} | null {
    if (event.method !== "item/completed") return null;
    const item = event.params.item;
    if (item.type !== "commandExecution" || typeof item.id !== "string") return null;
    return {threadId: event.params.threadId, itemId: item.id};
}
