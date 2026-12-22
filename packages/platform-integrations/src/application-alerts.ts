// The Discord message sent when someone applies, and the channels and roles it can use. The
// message names the role and team, never the applicant: who applied stays in the staff portal.
import type { AlertChoices } from '@lasvegasfortransit/platform-core/application-alerts';
import { formatDay, lasVegasDay } from '@lasvegasfortransit/platform-core/las-vegas-day';
import { t } from '@lasvegasfortransit/platform-core/messages';
import { digestToken } from '@lasvegasfortransit/platform-core/random-token';
import type { DueAlert } from '@lasvegasfortransit/platform-storage/application-alerts';
import {
  CATEGORY,
  permissionsIn,
  readServer,
  VIEW_CHANNEL,
  type Channel,
  type Role,
} from './discord-channels';
import { DiscordHttp } from './discord-http';
import {
  discordId,
  DiscordApiFailure,
  object,
  parseDiscordGuildMember,
  type DiscordConfiguration,
  type DiscordOptions,
} from './discord-types';
import { STAFF_ORIGIN } from './member-notices';
import { taskMarkdown, type DiscordTaskComponent } from './notion-task-cards';

export interface DiscordAlertBody {
  flags: number;
  /** Only the chosen person or role can be pinged, whatever the text says. */
  allowed_mentions: { parse: never[]; users?: string[]; roles?: string[] };
  components: DiscordTaskComponent[];
  nonce?: string;
  enforce_nonce?: true;
}
export type AlertMention = { userId: string } | { roleId: string } | null;

const SEND_MESSAGES = 1n << 11n;
const MENTION_ANY_ROLE = 1n << 17n;
// Text and announcement channels: the ones that take a plain message.
const POSTABLE = new Set([0, 5]);
const COMPONENTS = 32768;

function body(mention: AlertMention, text: string, link: { label: string; url: string }) {
  const ping = mention && ('userId' in mention ? `<@${mention.userId}>` : `<@&${mention.roleId}>`);
  const message: DiscordAlertBody = {
    flags: COMPONENTS,
    allowed_mentions: {
      parse: [],
      ...(mention &&
        ('userId' in mention ? { users: [mention.userId] } : { roles: [mention.roleId] })),
    },
    components: [
      { type: 10, content: ping ? `${ping} ${text}` : text },
      { type: 1, components: [{ type: 2, style: 5, ...link }] },
    ],
  };
  return message;
}
export function renderApplicationAlert(alert: DueAlert, mention: AlertMention): DiscordAlertBody {
  const values = {
    title: taskMarkdown(alert.title),
    team: taskMarkdown(alert.team ?? ''),
    date: formatDay(lasVegasDay(new Date(alert.replyBy))),
  };
  return body(
    mention,
    alert.team ? t('applicationAlerts.role', values) : t('applicationAlerts.team', values),
    {
      label: t('applicationAlerts.open'),
      url: `${STAFF_ORIGIN}/applications/${alert.applicationId}/`,
    },
  );
}
export function renderTestAlert(mention: AlertMention): DiscordAlertBody {
  return body(mention, t('applicationAlerts.test'), {
    label: t('applicationAlerts.openAll'),
    url: `${STAFF_ORIGIN}/applications/`,
  });
}

/** Runs in the jobs Worker, which holds the bot token. */
export class DiscordAlertClient {
  private readonly http: DiscordHttp;
  private readonly authorization: string;
  private server: {
    roles: Role[];
    channels: Channel[];
    bot: { roleIds: Set<string>; memberId: string };
  } | null = null;
  constructor(
    private readonly configuration: DiscordConfiguration,
    options: DiscordOptions = {},
  ) {
    this.http = new DiscordHttp(options);
    this.authorization = `Bot ${configuration.botToken}`;
  }
  private async member(id: string) {
    const found = await this.http.request(`/guilds/${this.configuration.guildId}/members/${id}`, {
      authorization: this.authorization,
      unknownMember: true,
    });
    return found === null ? null : parseDiscordGuildMember(found);
  }
  private async load() {
    if (this.server) return this.server;
    const user = object(
      await this.http.request('/users/@me', { authorization: this.authorization }),
    );
    const bot = discordId(user.id) ? await this.member(user.id) : null;
    if (!bot) throw new DiscordApiFailure('invalid_response');
    this.server = {
      ...(await readServer(this.http, this.configuration)),
      bot: { roleIds: new Set(bot.roleIds), memberId: bot.id },
    };
    return this.server;
  }
  private may(
    channel: Channel,
    holder: { roleIds: ReadonlySet<string>; memberId?: string },
    needed: bigint,
  ) {
    const allowed = permissionsIn(
      this.configuration.guildId,
      this.server?.roles ?? [],
      holder,
      channel,
    );
    return (allowed & needed) === needed;
  }

  /** Channels the bot can post in, in Discord's order, and roles it can ping. */
  async choices(): Promise<AlertChoices> {
    const { roles, channels, bot } = await this.load();
    const categories = new Map(channels.filter((c) => c.type === CATEGORY).map((c) => [c.id, c]));
    const category = (c: Channel) => (c.parentId ? categories.get(c.parentId) : undefined);
    const rank = (c: Channel) => category(c)?.position ?? -1;
    return {
      channels: channels
        .filter((c) => POSTABLE.has(c.type) && this.may(c, bot, VIEW_CHANNEL | SEND_MESSAGES))
        .sort((a, b) => rank(a) - rank(b) || a.position - b.position || a.id.localeCompare(b.id))
        .slice(0, 200)
        .map((c) => ({ id: c.id, name: c.name, category: category(c)?.name ?? null })),
      roles: roles
        .filter((r) => r.id !== this.configuration.guildId && !r.managed && r.name)
        .filter((r) => r.mentionable || channels.some((c) => this.may(c, bot, MENTION_ANY_ROLE)))
        .map((r) => ({ id: r.id, name: r.name ?? '' }))
        .sort((a, b) => a.name.localeCompare(b.name))
        .slice(0, 200),
    };
  }
  /** A ping only reaches someone who can see the channel. */
  async reaches(
    channelId: string,
    mention: AlertMention,
  ): Promise<'ok' | 'missing' | 'cannot_see'> {
    if (!mention) return 'ok';
    const { roles, channels, bot } = await this.load();
    const channel = channels.find((c) => c.id === channelId);
    if (!channel) return 'missing';
    if ('roleId' in mention) {
      const role = roles.find((r) => r.id === mention.roleId);
      if (!role || !(role.mentionable || this.may(channel, bot, MENTION_ANY_ROLE)))
        return 'missing';
      return this.may(channel, { roleIds: new Set([role.id]) }, VIEW_CHANNEL) ? 'ok' : 'cannot_see';
    }
    const person = await this.member(mention.userId);
    if (!person) return 'missing';
    const holder = { roleIds: new Set(person.roleIds), memberId: person.id };
    return this.may(channel, holder, VIEW_CHANNEL) ? 'ok' : 'cannot_see';
  }
  /** The same `key` posts once, even when a retry follows a lost answer. */
  async post(channelId: string, message: DiscordAlertBody, key: string): Promise<void> {
    if (!discordId(channelId)) throw new DiscordApiFailure('invalid_response');
    const response = object(
      await this.http.request(`/channels/${channelId}/messages`, {
        method: 'POST',
        authorization: this.authorization,
        jsonBody: {
          ...message,
          nonce: (await digestToken(key)).slice(0, 24),
          enforce_nonce: true,
        },
      }),
    );
    if (!discordId(response.id) || response.channel_id !== channelId)
      throw new DiscordApiFailure('invalid_response');
  }
}
