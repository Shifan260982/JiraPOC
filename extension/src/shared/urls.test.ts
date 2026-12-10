import { describe, expect, it } from "vitest";
import { originPattern } from "./settings";
import { normaliseUrl } from "./urls";

describe("normaliseUrl", () => {
  it("drops plain fragments and trailing slashes but keeps hash routes", () => {
    expect(normaliseUrl("https://tool.example.com/projects/#top")).toBe("https://tool.example.com/projects");
    expect(normaliseUrl("https://tool.example.com/#/epic/1")).toBe("https://tool.example.com/#/epic/1");
    expect(normaliseUrl("/projects/2", "https://tool.example.com/x")).toBe("https://tool.example.com/projects/2");
  });
  it("rejects non-http URLs", () => {
    expect(normaliseUrl("javascript:alert(1)")).toBeNull();
    expect(normaliseUrl("mailto:a@b.c")).toBeNull();
    expect(normaliseUrl("not a url")).toBeNull();
  });
});

describe("originPattern", () => {
  it("asks for the whole site of a page or server, and nothing for non-web addresses", () => {
    expect(originPattern("https://tool.example.com/projects/1?x=2")).toBe("https://tool.example.com/*");
    expect(originPattern("http://localhost:8001")).toBe("http://localhost:8001/*");
    expect(originPattern("chrome://extensions")).toBeNull();
  });
});
