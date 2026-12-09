import {describe, expect, it} from "vitest";
import {CodexSessionToolCalls} from "../CodexSessionToolCalls";
import type {ThreadBackgroundTerminal} from "../async-tasks/BackgroundTerminalApi";
import {
    completedCommandExecution,
    vibeBackgroundTerminalClearedUpdate,
    vibeBackgroundTerminals,
    vibeBackgroundTerminalUpdate,
} from "../vibe/backgroundTerminals";
import type {ServerNotification} from "../app-server";

const terminals: ThreadBackgroundTerminal[] = [
    {itemId: "item-a", processId: "1", command: "sleep 1", cwd: "/workspace"},
    {itemId: "item-b", processId: "2", command: "x".repeat(600), cwd: "/tmp"},
];

describe("v1 background terminals", () => {
    it("keeps only terminals whose item was open on the interrupted turn", () => {
        const calls = new CodexSessionToolCalls();
        calls.start("item-a", true, "turn-1");
        calls.start("item-b", true, "turn-2");
        calls.start("item-c", false, "turn-1");

        expect(vibeBackgroundTerminals(terminals, calls.itemIdsForTurn("turn-1"))).toEqual([
            {itemId: "item-a", processId: "1", command: "sleep 1", cwd: "/workspace"},
        ]);
    });

    it("returns every listed terminal when the caller has no turn to filter", () => {
        const [first, second] = vibeBackgroundTerminals(terminals, null);
        expect(first).toMatchObject({itemId: "item-a"});
        expect(second?.command).toHaveLength(500);
    });

    it("drops a terminal that has no process id", () => {
        const listed = [{itemId: "item-a", processId: "", command: "sleep", cwd: "/workspace"}];
        expect(vibeBackgroundTerminals(listed, null)).toEqual([]);
    });

    it("hangs a list on the first tool call and a clear without an item on a notice", () => {
        const listed = vibeBackgroundTerminalUpdate([
            {itemId: "item-a", processId: "1", command: "sleep 1", cwd: "/workspace"},
        ]);
        expect(listed).toMatchObject({
            sessionUpdate: "tool_call_update",
            toolCallId: "item-a",
            _meta: {vibe: {background_terminal: {count: 1}}},
        });

        const cleared = vibeBackgroundTerminalClearedUpdate("item-a");
        expect(cleared).toMatchObject({sessionUpdate: "tool_call_update", toolCallId: "item-a"});

        const gone = vibeBackgroundTerminalClearedUpdate(null);
        expect(gone).toMatchObject({
            sessionUpdate: "notice",
            severity: "info",
            _meta: {vibe: {background_terminal: {count: 0, clearedItemId: null}}},
        });
    });

    it("reads a finished command execution off the notification", () => {
        const event = {
            method: "item/completed",
            params: {
                threadId: "thread-1",
                item: {type: "commandExecution", id: "item-a"},
            },
        } as ServerNotification;
        expect(completedCommandExecution(event)).toEqual({threadId: "thread-1", itemId: "item-a"});
        expect(completedCommandExecution({method: "turn/completed"} as ServerNotification)).toBeNull();
    });
});
