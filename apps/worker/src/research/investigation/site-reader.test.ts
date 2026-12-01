import { describe, expect, it } from "vitest";
import { fakePageGateway, page } from "../../test/fake-pages.ts";
import { ToolFailedError } from "../../tools/tool-errors.ts";
import type { ToolGateway } from "../../tools/tool-gateway.ts";
import { readPageTool } from "../../tools/web-reader.ts";
import { ResearchError } from "../research-services.ts";
import { createSiteReader } from "./site-reader.ts";

const HOME = "https://northwind.example/";
const ABOUT = "https://northwind.example/about";
const TEAM = "https://www.northwind.example/team";
const unusedClient = { callTool: () => Promise.reject(new Error("not used")) };

function reader(gateway: ToolGateway, maxPages = 3) {
  return createSiteReader({
    gateway,
    readPage: readPageTool(unusedClient),
    domain: "northwind.example",
    researchRunId: null,
    maxPages,
  });
}

async function readWithTool(siteReader: ReturnType<typeof reader>, url: string) {
  const execute = siteReader.readPageTool.execute;
  if (execute === undefined) throw new Error("the tool can run");
  const options = { toolCallId: "call-1", messages: [] } as unknown as Parameters<
    typeof execute
  >[1];
  return (await execute({ url }, options)) as unknown;
}

describe("site reader", () => {
  it("reads the homepage and pages on the same site", async () => {
    const gateway = fakePageGateway([
      page(HOME, "Welcome", [ABOUT]),
      page(ABOUT, "About us"),
      page(TEAM, "Our team"),
    ]);
    const siteReader = reader(gateway);

    const homepage = await siteReader.readHomepage(HOME);
    const about = await readWithTool(siteReader, ABOUT);
    const team = await readWithTool(siteReader, TEAM);

    expect(homepage.page).toMatchObject({
      url: HOME,
      text: "Welcome",
      links: [`${ABOUT} — ${ABOUT}`],
    });
    expect(homepage.links).toEqual([{ url: ABOUT, text: ABOUT }]);
    expect(about).toMatchObject({ url: ABOUT, text: "About us" });
    expect(team).toMatchObject({ url: TEAM, text: "Our team" });
    expect(siteReader.pagesRead()).toEqual([
      { url: HOME, captureId: "capture-1", emails: [], phones: [], profileLinks: [] },
      { url: ABOUT, captureId: "capture-2", emails: [], phones: [], profileLinks: [] },
      { url: TEAM, captureId: "capture-3", emails: [], phones: [], profileLinks: [] },
    ]);
  });

  it("reads several pages at once and leaves out the ones that fail", async () => {
    const gateway = fakePageGateway([page(HOME, "Welcome"), page(ABOUT, "About us")]);
    const siteReader = reader(gateway);
    await siteReader.readHomepage(HOME);

    const pages = await siteReader.readPages([ABOUT, TEAM]);

    expect(pages.map((read) => read.text)).toEqual(["About us"]);
    expect(await readWithTool(siteReader, TEAM)).toEqual({ error: "This page was already read." });
  });

  it("refuses other sites, repeats and pages over the limit without fetching", async () => {
    const gateway = fakePageGateway([page(HOME, "Welcome"), page(ABOUT, "About us")]);
    const siteReader = reader(gateway, 2);
    await siteReader.readHomepage(HOME);

    expect(await readWithTool(siteReader, "https://evil.example/")).toEqual({
      error: "Only pages on northwind.example can be read.",
    });
    expect(await readWithTool(siteReader, "https://northwind.example#top")).toEqual({
      error: "This page was already read.",
    });
    expect(await readWithTool(siteReader, ABOUT)).toMatchObject({ text: "About us" });
    expect(await readWithTool(siteReader, TEAM)).toEqual({
      error: "The page limit for this company is reached. Write the report now.",
    });
    expect(gateway.requestedUrls).toEqual([HOME, ABOUT]);
  });

  it("tells the model when a page cannot be read", async () => {
    const siteReader = reader(fakePageGateway([page(HOME, "Welcome")]));

    expect(await readWithTool(siteReader, ABOUT)).toEqual({
      error: "The page answered with status 404",
    });
  });

  it("fails the company when its homepage refuses to be read", async () => {
    const siteReader = reader(fakePageGateway([]));

    await expect(siteReader.readHomepage(HOME)).rejects.toThrow(
      new ResearchError("The website could not be read: The page answered with status 404"),
    );
  });

  it("lets a crashed web reader fail the job so it can be retried", async () => {
    const gateway: ToolGateway = {
      call: () => Promise.reject(new ToolFailedError("web.read_page could not be reached")),
    };

    await expect(reader(gateway).readHomepage(HOME)).rejects.toBeInstanceOf(ToolFailedError);
  });
});
