import { createLogger } from "@caa/logger";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { useTestInfrastructure } from "../test/infrastructure.ts";
import { createCreditGuard } from "./credit-guard.ts";
import { ToolResultError } from "./tool-errors.ts";
import { createToolGateway } from "./tool-gateway.ts";
import type { McpConnection } from "./mcp-connection.ts";
import { READ_PAGE, connectWebReader, readPageTool } from "./web-reader.ts";

const infrastructure = useTestInfrastructure("caa-test-web-reader");
let connection: McpConnection;

beforeAll(async () => {
  connection = await connectWebReader("silent");
});

afterAll(async () => {
  await connection.close();
});

describe("web reader over stdio", () => {
  it("starts the real MCP server and offers read_page", async () => {
    const { tools } = await connection.client.listTools();

    expect(tools.map((tool) => tool.name)).toEqual(["read_page"]);
  });

  it("passes the server's refusal back through the gateway", async () => {
    const gateway = createToolGateway({
      ...infrastructure,
      creditGuard: createCreditGuard(infrastructure),
      logger: createLogger("test", "silent"),
    });

    const call = gateway.call(
      readPageTool(connection.tools),
      { url: "http://localhost/admin" },
      { researchRunId: null, allowedTools: new Set([READ_PAGE]) },
    );

    await expect(call).rejects.toEqual(new ToolResultError("localhost is a local network name"));
  });
});
