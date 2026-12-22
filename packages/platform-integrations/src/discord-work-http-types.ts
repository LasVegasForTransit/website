import type { DiscordTaskComponent } from './notion-task-cards';
import type { DiscordTaskMessage } from './notion-task-cards';
export type DiscordWorkBody =
  | { flags: number }
  | { topic: string }
  | { name: string }
  | { applied_tags: string[] }
  | { name: string; type: 0 | 4 | 15; parent_id?: string; topic?: string }
  | {
      name: string;
      auto_archive_duration: number;
      message?: DiscordTaskMessage;
      applied_tags?: string[];
    };

/** The message that tells staff someone applied. */
export interface DiscordAlertBody {
  flags: number;
  /** Only the chosen person or role can be pinged, whatever the text says. */
  allowed_mentions: { parse: never[]; users?: string[]; roles?: string[] };
  components: DiscordTaskComponent[];
  nonce?: string;
  enforce_nonce?: true;
}
