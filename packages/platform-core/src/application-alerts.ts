/** What the staff portal and the jobs worker say to each other about Discord alerts. */
export interface AlertChannel {
  id: string;
  name: string;
  /** The Discord category it sits in. */
  category: string | null;
}
export interface AlertChoices {
  channels: AlertChannel[];
  roles: { id: string; name: string }[];
}
/** `person:<id>` is an administrator, `role:<id>` is a Discord role, and '' pings nobody. */
export type AlertPing = '' | `person:${string}` | `role:${string}`;
export type AlertOutcome =
  | 'ok'
  | 'invalid'
  | 'forbidden'
  /** The bot can no longer post in that channel. */
  | 'channel_unavailable'
  /** That person has left LVBT, the staff list, or the Discord server. */
  | 'ping_unavailable'
  /** They would not see the ping, because the channel is hidden from them. */
  | 'ping_cannot_see'
  | 'off'
  | 'unavailable';
