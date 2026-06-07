import { describe, expect, test } from "bun:test";
import { toolInputSchemas, getToolContracts, DANGEROUS_TOOLS, Mode } from "../schemas";

describe("toolInputSchemas", () => {
  test("readFile parses valid input", () => {
    const result = toolInputSchemas.readFile.parse({ path: "src/index.ts" });
    expect(result.path).toBe("src/index.ts");
  });

  test("readFile rejects missing path", () => {
    expect(() => toolInputSchemas.readFile.parse({})).toThrow();
  });

  test("writeFile parses valid input", () => {
    const result = toolInputSchemas.writeFile.parse({
      path: "test.txt",
      content: "hello",
    });
    expect(result.path).toBe("test.txt");
    expect(result.content).toBe("hello");
  });

  test("bash parses with optional fields", () => {
    const result = toolInputSchemas.bash.parse({
      command: "ls -la",
      description: "List files",
      timeout: 5000,
    });
    expect(result.command).toBe("ls -la");
    expect(result.description).toBe("List files");
    expect(result.timeout).toBe(5000);
  });

  test("bash parses with only required fields", () => {
    const result = toolInputSchemas.bash.parse({ command: "echo hi" });
    expect(result.command).toBe("echo hi");
    expect(result.description).toBeUndefined();
  });

  test("gitDiff defaults staged to false", () => {
    const result = toolInputSchemas.gitDiff.parse({ path: "." });
    expect(result.staged).toBe(false);
  });

  test("gitDiff accepts staged: true", () => {
    const result = toolInputSchemas.gitDiff.parse({ path: ".", staged: true });
    expect(result.staged).toBe(true);
  });

  test("memorySearch defaults limit to 5", () => {
    const result = toolInputSchemas.memorySearch.parse({ query: "auth" });
    expect(result.query).toBe("auth");
    expect(result.limit).toBe(5);
  });

  test("memorySearch accepts custom limit", () => {
    const result = toolInputSchemas.memorySearch.parse({
      query: "auth",
      limit: 10,
    });
    expect(result.limit).toBe(10);
  });

  test("glob defaults path to .", () => {
    const result = toolInputSchemas.glob.parse({ pattern: "*.ts" });
    expect(result.path).toBe(".");
  });

  test("grep accepts optional include", () => {
    const result = toolInputSchemas.grep.parse({
      pattern: "test",
      path: "src",
      include: "*.ts",
    });
    expect(result.include).toBe("*.ts");
  });
});

describe("getToolContracts", () => {
  test("returns read-only tools in PLAN mode", () => {
    const contracts = getToolContracts(Mode.PLAN);
    expect(contracts.readFile).toBeDefined();
    expect(contracts.listDirectory).toBeDefined();
    expect(contracts.glob).toBeDefined();
    expect(contracts.grep).toBeDefined();
    expect(contracts.memorySearch).toBeDefined();
    expect(contracts.gitStatus).toBeDefined();
    expect(contracts.gitDiff).toBeDefined();
    expect((contracts as any).writeFile).toBeUndefined();
    expect((contracts as any).bash).toBeUndefined();
  });

  test("returns all tools in BUILD mode", () => {
    const contracts = getToolContracts(Mode.BUILD);
    expect(contracts.readFile).toBeDefined();
    expect(contracts.writeFile).toBeDefined();
    expect(contracts.editFile).toBeDefined();
    expect(contracts.bash).toBeDefined();
    expect(contracts.memorySearch).toBeDefined();
    expect(contracts.gitCommit).toBeDefined();
  });
});

describe("DANGEROUS_TOOLS", () => {
  test("contains bash", () => {
    expect(DANGEROUS_TOOLS.has("bash")).toBe(true);
  });

  test("contains gitCommit", () => {
    expect(DANGEROUS_TOOLS.has("gitCommit")).toBe(true);
  });

  test("does not contain readFile", () => {
    expect(DANGEROUS_TOOLS.has("readFile")).toBe(false);
  });

  test("does not contain memorySearch", () => {
    expect(DANGEROUS_TOOLS.has("memorySearch")).toBe(false);
  });
});
