import { defineBackground } from "wxt/utils/define-background";
import { FirefoxAdapter } from "../adapters/firefox/adapter";
import { startCore } from "../core/core";

export default defineBackground(() => {
  startCore(new FirefoxAdapter());
});
