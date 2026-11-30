// The part of web-ext's Node API the tests use; web-ext ships no types.
declare module "web-ext" {
  interface LintMessage {
    code: string;
    message: string;
  }
  const webExt: {
    cmd: {
      lint(
        params: { sourceDir: string; output: "json" | "text"; selfHosted: boolean; boring: boolean },
        options: { shouldExitProgram: boolean },
      ): Promise<{ errors: LintMessage[]; warnings: LintMessage[] }>;
    };
  };
  export default webExt;
}
