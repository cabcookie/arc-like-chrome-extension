// The command bar page's end of its messages to the core (ARC-91): runtime
// messages, answered by the core's handler in the background script.

import type { CommandBarChannel } from "../../command-bar/channel";
import type { CommandBarState, CommandBarStateRequest } from "../../core/command-bar/messages";
import type { OpenSearchResultRequest, SearchSpaceRequest, SearchTarget } from "../../core/visits/messages";
import type { SearchResult } from "../../core/visits/search";
import { firefox } from "./firefox";

export class FirefoxCommandBarChannel implements CommandBarChannel {
  async barState(): Promise<CommandBarState> {
    const request: CommandBarStateRequest = { type: "commandBarState" };
    return (await firefox.runtime.sendMessage(request)) as CommandBarState;
  }

  async search(query: string, limit: number): Promise<SearchResult[]> {
    const request: SearchSpaceRequest = { type: "searchSpace", query, limit };
    return (await firefox.runtime.sendMessage(request)) as SearchResult[];
  }

  async open(target: SearchTarget): Promise<void> {
    const request: OpenSearchResultRequest = { type: "openSearchResult", result: target };
    await firefox.runtime.sendMessage(request);
  }
}
