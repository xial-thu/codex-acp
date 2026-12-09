import {describe, expect, it} from "vitest";
import {AcpToolCallRenderer, textContent} from "../tool-calls/AcpToolCallRenderer";
import {ClientCapabilities} from "../tool-calls/ClientCapabilities";
import {CommandReporter} from "../tool-calls/reporters/CommandReporter";
import type {ThreadItem} from "../app-server/v2";

type CommandItem = ThreadItem & {type: "commandExecution"};

function command(id: string, status: CommandItem["status"], aggregatedOutput: string | null, exitCode: number | null): CommandItem {
    return {
        type: "commandExecution",
        id,
        pluginId: null,
        scriptPath: null,
        command: "printf '*\\nsecond\\n'",
        cwd: "/workspace",
        processId: "pid",
        source: "agent",
        status,
        commandActions: [],
        aggregatedOutput,
        exitCode,
        durationMs: 10,
    };
}

function renderedContent(reporter: CommandReporter, item: CommandItem) {
    const facts = reporter.completed(item);
    const rendered = new AcpToolCallRenderer(ClientCapabilities.DEFAULT).render(facts);
    return {facts, content: "content" in rendered ? rendered.content : undefined};
}

describe("command output that skipped its first chunk", () => {
    it("sends the aggregated output as content when the streamed bytes are short", () => {
        const reporter = new CommandReporter();
        reporter.started(command("cmd", "inProgress", null, null));
        reporter.outputDelta("cmd", "second\n");

        const {facts, content} = renderedContent(reporter, command("cmd", "completed", "*\nsecond\n", 0));

        expect(facts.standard?.commandEnd?.replaceStreamedOutput).toBe(true);
        expect(content).toEqual([textContent("*\nsecond\n")]);
    });

    it("leaves a stream that already matches the aggregated output", () => {
        const reporter = new CommandReporter();
        reporter.started(command("cmd", "inProgress", null, null));
        reporter.outputDelta("cmd", "*\nsecond\n");

        const {facts, content} = renderedContent(reporter, command("cmd", "completed", "*\nsecond\n", 0));

        expect(facts.standard?.commandEnd?.replaceStreamedOutput).toBe(false);
        expect(content).toBeUndefined();
    });

    it("does not also put a one-shot command into content", () => {
        const reporter = new CommandReporter();
        reporter.started(command("cmd", "inProgress", null, null));

        const {facts, content} = renderedContent(reporter, command("cmd", "completed", "*\nsecond\n", 0));

        expect(facts.standard?.commandEnd?.replaceStreamedOutput).toBe(false);
        expect(content).toBeUndefined();
    });
});
