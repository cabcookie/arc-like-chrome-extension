// The parts of the core the settings file reads and writes (ARC-114).

import type { BrowserAdapter } from "../adapter";
import type { ExperimentalFlags } from "../experimental/flags";
import type { FolderState } from "../sidebar/folders";
import type { Spaces } from "../spaces/spaces";
import type { Adoption } from "../tabs/adoption";
import type { CleanUpPeriodSetting } from "../tabs/clean-up-period";

export interface SettingsFileParts {
  adapter: BrowserAdapter;
  spaces: Spaces;
  adoption: Adoption;
  cleanUpPeriod: CleanUpPeriodSetting;
  experimental: ExperimentalFlags;
  folders: FolderState;
}
