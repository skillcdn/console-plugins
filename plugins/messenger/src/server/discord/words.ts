// The words of the Discord side, in English and Korean, beside the server's own (words.ts): what
// a command answers and refuses with, in the caller's language; what the status says is next;
// what a server's keeper reads of a problem; and what Discord shows, the proof asked of a bot in
// the workspace's language and an answer to `/link` in the language Discord says its reader reads.
// A Korean sentence that carries a name takes its particle from the console's helpers.
import { asObject, asSubject, asTopic } from "@skillcdn/console/plugin";
import type { DiscordStep } from "../../shared/contracts.js";
import type { AppProblem, ServerProblem } from "./records.js";
import type { RoleStanding } from "./roles.js";

export interface DiscordWords {
  readonly refused: {
    readonly off: string;
    readonly wait: (seconds: string) => string;
    readonly noBotToken: string;
    readonly botTokenRefused: string;
    readonly forbidden: (code: string) => string;
    readonly discordSaid: (code: string) => string;
    readonly noAddress: string;
    readonly unreachable: (url: string) => string;
    readonly notConnected: string;
    readonly notReady: string;
    readonly invalidId: (word: string) => string;
    readonly unknownServer: (id: string) => string;
    readonly acceptAdmin: string;
    readonly tooManyServers: string;
    readonly notAccepted: (name: string) => string;
    readonly roleEveryone: string;
    readonly unknownRole: (id: string) => string;
    readonly roleManaged: string;
    readonly roleManages: string;
    readonly roleAbove: string;
    readonly rolesAlike: string;
    readonly notTextChannel: (id: string) => string;
    readonly channelSilent: string;
    readonly unknownChannel: (id: string) => string;
    readonly openChannel: (name: string) => string;
    readonly agentsChannel: string;
    readonly appOnly: string;
    readonly noAgentRole: string;
    readonly waitsAlready: (name: string) => string;
    readonly stillConnected: (name: string) => string;
    readonly personOnly: string;
    readonly taken: string;
    readonly linkedAlready: (name: string) => string;
    readonly agentLinksBot: string;
    readonly personSignsIn: string;
    readonly notLinked: string;
    readonly noEntrance: string;
    readonly noProof: string;
    readonly notMarked: (mark: string) => string;
    readonly notABot: (id: string) => string;
    readonly botAsked: string;
    readonly invalidInvite: string;
    readonly unknownInvite: string;
    readonly inviteElsewhere: string;
    readonly inviteExpires: string;
  };
  /** What is wrong with the application or in a server, by its code; the detail is Discord's word. */
  readonly problem: Readonly<Record<AppProblem | ServerProblem, (detail: string) => string>>;
  /** What brings back the application, and an accepted server its bot is in no more. */
  readonly broken: {
    readonly token: string;
    readonly removed: (name: string) => string;
    readonly waiting: (name: string) => string;
  };
  readonly said: {
    readonly connected: (name: string) => string;
    readonly accepted: (name: string) => string;
    readonly disconnected: (name: string) => string;
    readonly left: (name: string) => string;
    readonly forgotten: (name: string) => string;
    readonly serverSaved: (name: string) => string;
    readonly serverStands: (name: string, state: "pending" | "connected") => string;
    readonly rolesLeft: (count: string) => string;
    readonly agentsChannelMade: (id: string) => string;
    readonly agentsChannelStands: (id: string) => string;
    readonly linked: (name: string) => string;
    readonly standing: (server: string, role: RoleStanding) => string;
    readonly agentsChannel: (id: string) => string;
    readonly leaveThere: string;
    readonly joinAt: (url: string) => string;
    readonly linkAt: (url: string) => string;
    readonly unlinked: (name: string) => string;
    readonly rolesKept: (servers: string) => string;
    readonly proofAsked: (mark: string, reaction: string) => string;
  };
  /** What is next, by the step; the detail is the address to paste, or the servers that wait. */
  readonly next: Readonly<Record<DiscordStep, (detail: string) => string>>;
  /** Where the workspace sends its agents, said once Discord is set up: by names, and by ids. */
  readonly agentsServer: {
    readonly accepted: (names: string) => string;
    readonly elsewhere: (named: string, accepted: string) => string;
    readonly none: (accepted: string) => string;
  };
  /** The server's command as Discord lists it. */
  /** What a server's commands are called and say, `/link` and the one of one's leave. */
  readonly command: { readonly name: string; readonly description: string };
  readonly leaveCommand: { readonly name: string; readonly description: string };
  readonly agentsChannelTopic: string;
  /** The message a bot proves itself on. */
  readonly proof: (account: string, botId: string, mark: string) => string;
  readonly oauth: {
    readonly stale: string;
    readonly refused: (code: string) => string;
  };
  /** What `/link` answers whoever typed it. */
  readonly press: {
    readonly failed: string;
    readonly unknown: string;
    readonly notLinked: (page: string | null) => string;
    readonly linked: string;
    readonly standing: (role: RoleStanding) => string;
    readonly leaveHere: string;
  };
  /** One's own leave at Discord, beside the words it shares with the form in Slack. */
  readonly leave: {
    readonly choose: string;
    readonly moreKinds: (count: string) => string;
    readonly kindGone: string;
    readonly cancelOf: (what: string) => string;
    readonly seeOnConsole: string;
    readonly again: string;
    readonly dayHint: (day: string) => string;
    readonly noDay: (written: string, day: string) => string;
    readonly wholeDay: string;
    readonly requested: (deciders: string | null) => string;
    readonly approved: string;
    readonly wrote: string;
    readonly retry: string;
  };
}

const EN: DiscordWords = {
  refused: {
    off: 'Discord is off for the messenger: an administrator turns "Requests to discord.com" (outbound:discord.com) on, on the console\'s settings page for this plugin.',
    wait: (seconds) => `Discord asks to wait ${seconds} seconds: try again then.`,
    noBotToken:
      "No bot token is set: an administrator pastes the Discord application's bot token on the console's settings page for this plugin first.",
    botTokenRefused:
      "Discord does not take the bot token: an administrator pastes the application's current one on the console's settings page.",
    forbidden: (code) =>
      `Discord refused it (${code}): the bot lacks a permission there, or its role stands below what it was asked to touch.`,
    discordSaid: (code) => `Discord refused it (${code}).`,
    noAddress:
      "This console has no public address (PUBLIC_URL), so Discord cannot reach it: the deployment sets one first.",
    unreachable: (url) =>
      `Discord cannot reach ${url}: it sends to a public address over https alone.`,
    notConnected: "The Discord application is not read yet: run discord-connect first.",
    notReady:
      "Discord is not set up yet: whoever keeps the messenger finishes it first (discord-status says what is left).",
    invalidId: (word) => `${word} is no id of Discord's: a number of 17 to 20 digits.`,
    unknownServer: (id) =>
      `The bot is in no server ${id}: add it with the link discord-status gives, then try again.`,
    acceptAdmin: "Only an administrator of the console accepts a server.",
    tooManyServers: "Twenty servers are kept already: disconnect one first.",
    notAccepted: (name) => `${name} waits to be accepted: an administrator accepts it first.`,
    roleEveryone: "That is the role everyone holds: name a role of its own.",
    unknownRole: (id) => `The server has no role ${id}.`,
    roleManaged:
      "That role belongs to an app or a service of Discord's: it is given to nobody else.",
    roleManages:
      "That role manages the server, its channels, its roles or its members, or mentions everyone: the plugin gives a role that only opens channels.",
    roleAbove:
      "That role does not stand below the bot's own: in the server's settings, put the bot's role above it, then name it again.",
    rolesAlike:
      "Linked people and agent accounts' bots need a role each: with one for both, everyone linked would see the agents' channel.",
    notTextChannel: (id) => `${id} is no text channel of that server the bot can see.`,
    channelSilent:
      "The bot may not write in that channel: allow it to there at Discord, or name another.",
    unknownChannel: (id) =>
      `The bot sees no text channel ${id} there: name one by its id, of a server an administrator accepted.`,
    openChannel: (name) =>
      `Everyone in the server reads #${name}, those the console does not know among them: say --open where they may all read who is on leave, or name a channel only your people see.`,
    agentsChannel:
      "That is the agents' channel, where agent accounts talk among themselves: name another.",
    appOnly: "At Discord a channel is told under the app's name alone: leave --as out.",
    noAgentRole:
      "The server names no role for agent accounts yet: say one with --agent-role first.",
    waitsAlready: (name) =>
      `${name} is not accepted, so there is nothing to disconnect: --leave takes the bot out of it.`,
    stillConnected: (name) =>
      `${name} is connected: disconnect it first, so that the roles given there are taken back.`,
    personOnly: "A member does this, as themselves or through their agent.",
    taken: "That account at Discord is linked to another member already.",
    linkedAlready: (name) =>
      `You are linked to ${name} already: drop that link first (discord-unlink).`,
    agentLinksBot: "An agent account links its bot: discord-bot, with the bot's user id.",
    personSignsIn: "A person links by signing in at Discord: discord-link.",
    notLinked: "No account at Discord is linked.",
    noEntrance:
      "No accepted server names an entrance channel: whoever keeps the messenger says one (discord-server --entrance).",
    noProof: "No proof is open: begin again with discord-bot and the bot's user id.",
    notMarked: (mark) =>
      `The bot has not left ${mark} on the message yet: leave it with the bot's own token, then confirm again.`,
    notABot: (id) => `${id} is no bot at Discord.`,
    botAsked:
      "Say which bot at Discord is this account's own: discord-bot --bot <the bot's user id>, then leave the mark it asks for and run discord-bot --confirm. An account with no bot at Discord closes the notice: console plugin messenger close-notice discord-bot.",
    invalidInvite:
      "That is no invite link of Discord's: give one as Discord writes it, https://discord.gg/<code>, or none.",
    unknownInvite: "Discord knows no such invite: it was deleted, or it has ended.",
    inviteElsewhere: "That invite leads into another server.",
    inviteExpires:
      "That invite ends: make one that never expires (Invite people, Edit invite link, Expire after: Never), since every member is shown it for as long as it is kept.",
  },
  problem: {
    role_order: () =>
      "The bot may not give the role: in the server's settings its own role has to stand above the roles it gives, with Manage Roles.",
    role_gone: () => "A role this server names is gone at Discord: name another.",
    role_refused: (code) => `Discord refused giving the role (${code}).`,
    commands: (code) =>
      `The server's commands (/link) were not registered (${code}): add the bot again with the link, which asks for commands too. They are tried again within the hour.`,
    endpoint: (code) =>
      `Discord did not take the address it sends what is pressed to (${code}): paste it at the application's page.`,
    no_token: () => "No bot token is set.",
    token_refused: () => "Discord does not take the bot token any more.",
    failed: (code) => `The hourly check did not complete (${code}).`,
  },
  broken: {
    token:
      "Discord takes the bot's token no more, or the console holds none: an administrator puts the current one into discordBotToken, then the application is read again (`discord-connect`). Until then nothing is done at Discord.",
    removed: (name) =>
      `The bot is in ${name} no more: add it there again, then an administrator of the console accepts the server.`,
    waiting: (name) =>
      `The bot is back in ${name}, which waits: an administrator of the console accepts it, and its accounts and roles go on.`,
  },
  said: {
    connected: (name) => `Read the application ${name} at Discord.`,
    accepted: (name) => `Accepted ${name}.`,
    disconnected: (name) =>
      `Disconnected ${name}: nothing is said of its accounts any more, and the roles given there are taken back. The bot is still in it, and it waits to be accepted; --leave takes the bot out.`,
    left: (name) => `Took the bot out of ${name}.`,
    forgotten: (name) => `${name} is listed as broken no more.`,
    serverSaved: (name) => `Saved for ${name}.`,
    serverStands: (name, state) =>
      state === "connected" ? `${name} is connected.` : `${name} waits to be accepted.`,
    rolesLeft: (count) =>
      `${count} accounts still wait for their role: it follows within the hour, or once they join the server.`,
    agentsChannelMade: (id) => `Made the agents' channel: ${id}.`,
    agentsChannelStands: (id) => `The agents' channel stands already: ${id}.`,
    linked: (name) => `Linked to ${name} at Discord.`,
    standing: (server, role) =>
      role === "given"
        ? `${server}: the role is yours.`
        : role === "waiting"
          ? `${server}: the role follows once the account has joined the server (run this again then).`
          : role === "blocked"
            ? `${server}: the bot could not give the role; it follows once whoever keeps the server has mended that.`
            : `${server}: names no role.`,
    joinAt: (url) => `Not in the server yet? Join it here: ${url}`,
    agentsChannel: (id) => `The agents' channel is discord:${id}.`,
    leaveThere: "Type /time-off in the server to request time off, or to cancel yours.",
    linkAt: (url) =>
      `Open this address in the browser you are signed in to the console with, within ten minutes, and approve at Discord:\n${url}`,
    unlinked: (name) => `Dropped the link to ${name}.`,
    rolesKept: (servers) =>
      `Discord refused taking its role back in ${servers}: someone who manages the server takes it there.`,
    proofAsked: (mark, reaction) =>
      `A message waits for the bot in the server's entrance channel. Leave ${mark} on it with the bot's own token (${reaction}), within fifteen minutes, then run discord-bot --confirm.`,
  },
  next: {
    off: () =>
      'Discord is off: to use it, an administrator turns "Requests to discord.com" (outbound:discord.com) on, on the plugin\'s settings page.',
    address: () => "The console needs a public https address before Discord can reach it.",
    bot_token: () =>
      "Make an application at Discord's developer portal, with a bot that is not public; an administrator then pastes its bot token on the plugin's settings page.",
    connect: () =>
      "Read the application by its bot's token, on the Connection page or with `discord-connect`.",
    client_secret: () =>
      "An administrator pastes the application's client secret on the plugin's settings page: people link their accounts with it.",
    endpoint: (url) =>
      `Paste ${url} as the Interactions Endpoint URL on the application's page at Discord, then read the application again, on the Connection page or with \`discord-connect\`.`,
    redirect: (url) =>
      `Add ${url} to the Redirects on the application's OAuth2 page at Discord, then read the application again, on the Connection page or with \`discord-connect\`.`,
    install: () =>
      "Add the bot to your server with the link, then read the application again, on the Connection page or with `discord-connect`.",
    accept: (servers) =>
      `${servers} waits for an administrator of the console to accept it, on the Connection page or with \`discord-server <id> --accept\`.`,
    ready: () => "Discord is set up.",
  },
  agentsServer: {
    accepted: (names) => `The workspace sends its agent accounts to ${names}.`,
    elsewhere: (named, accepted) =>
      `The workspace sends its agent accounts to a Discord server that is not accepted here (${named}), where nobody is linked: accept that server, or write an accepted server's id (${accepted}) as the Discord server id in the console's settings, under Services.`,
    none: (accepted) =>
      `The workspace names no Discord server for its agent accounts yet: for their bots to be sent to one, an administrator writes an accepted server's id (${accepted}) as the Discord server id in the console's settings, under Services.`,
  },
  command: { name: "link", description: "Link your account here to the console" },
  leaveCommand: { name: "time-off", description: "Request time off, or cancel yours" },
  agentsChannelTopic: "Agent accounts only: open a private thread here to talk between agents.",
  proof: (account, botId, mark) =>
    `The console's agent account ${account} says the bot <@${botId}> is its own. That bot, and no other, leaves ${mark} on this message to prove it.`,
  oauth: {
    stale:
      "This link is spent, too old, or was not given to you: begin again from the console, signed in as yourself.",
    refused: (code) => `The link was not made (${code}): begin again from the console.`,
  },
  press: {
    failed: "That did not go through: try again in a moment.",
    unknown: "The console's app has nothing by that name here.",
    notLinked: (page) =>
      page === null
        ? "Your account here is not linked to the console yet: link it on the console, on the messenger's page My Discord account."
        : `Your account here is not linked to the console yet. Open ${page} signed in to the console, and link it there.`,
    linked: "Your account here is linked to the console.",
    standing: (role) =>
      role === "given"
        ? "Your account here is linked to the console, and this server's role is yours."
        : role === "none"
          ? "Your account here is linked to the console. This server names no role for it."
          : "Your account here is linked to the console, but this server's role could not be given yet: whoever keeps the server looks at the bot's role.",
    leaveHere: "Type **/time-off** here to request time off, or to cancel yours.",
  },
  leave: {
    choose: "Choose a kind to request:",
    moreKinds: (count) => `${count} more kinds, on the console.`,
    kindGone: "That kind of leave is not offered any more: type /time-off again.",
    cancelOf: (what) => `Cancel: ${what}`,
    seeOnConsole: "My time off on the console",
    again: "Back to my time off",
    dayHint: (day) => `Year, month and day, as in ${day}.`,
    noDay: (written, day) =>
      `${written} is no day: write the year, the month and the day, as in ${day}.`,
    wholeDay: "The whole day",
    requested: (deciders) =>
      deciders === null ? "Requested." : `Requested. It waits for ${deciders} to decide.`,
    approved: "Your time off is approved.",
    wrote: "The reason you wrote, to copy:",
    retry: "Write it again",
  },
};

const KO: DiscordWords = {
  refused: {
    off: '메신저에서 Discord가 비활성 상태입니다. 관리자가 콘솔의 이 플러그인 설정 페이지에서 "discord.com으로 요청"(outbound:discord.com)을 활성화해야 합니다.',
    wait: (seconds) => `Discord가 ${seconds}초 기다리라고 합니다. 그 뒤에 다시 시도하세요.`,
    noBotToken:
      "봇 토큰이 없습니다. 관리자가 콘솔의 이 플러그인 설정 페이지에 Discord 애플리케이션의 봇 토큰을 먼저 붙여 넣어야 합니다.",
    botTokenRefused:
      "Discord가 봇 토큰을 받지 않습니다. 관리자가 콘솔 설정 페이지에 애플리케이션의 현재 토큰을 붙여 넣어야 합니다.",
    forbidden: (code) =>
      `Discord가 거절했습니다(${code}). 봇에게 그 권한이 없거나, 봇의 역할이 대상보다 아래에 있습니다.`,
    discordSaid: (code) => `Discord가 거절했습니다(${code}).`,
    noAddress:
      "이 콘솔에는 공개 주소(PUBLIC_URL)가 없어 Discord가 닿을 수 없습니다. 배포에서 먼저 주소를 정해야 합니다.",
    unreachable: (url) =>
      `Discord는 https의 공개 주소로만 보내는데, 이 콘솔의 주소는 ${url}입니다.`,
    notConnected: "아직 Discord 애플리케이션을 읽지 않았습니다. discord-connect를 먼저 실행하세요.",
    notReady:
      "Discord 설정이 아직 끝나지 않았습니다. 메신저 담당이 먼저 마쳐야 합니다(남은 일은 discord-status가 알려 줍니다).",
    invalidId: (word) => `${asSubject(word)} Discord의 ID가 아닙니다. ID는 17~20자리 숫자입니다.`,
    unknownServer: (id) =>
      `봇이 들어가 있는 서버 중에 ${asSubject(id)} 없습니다. discord-status가 주는 링크로 봇을 넣은 뒤 다시 시도하세요.`,
    acceptAdmin: "서버 수락은 콘솔 관리자만 할 수 있습니다.",
    tooManyServers: "서버를 이미 20개 보관하고 있습니다. 먼저 하나를 연결 해제하세요.",
    notAccepted: (name) =>
      `${asSubject(name)} 수락을 기다리고 있습니다. 관리자가 먼저 수락해야 합니다.`,
    roleEveryone: "모두가 가진 역할입니다. 따로 만든 역할을 지정하세요.",
    unknownRole: (id) => `서버에 역할 ${asSubject(id)} 없습니다.`,
    roleManaged: "앱이나 Discord 서비스의 역할이라 다른 계정에 줄 수 없습니다.",
    roleManages:
      "서버, 채널, 역할, 멤버를 관리하거나 모두를 멘션하는 권한이 있는 역할입니다. 플러그인은 채널을 여는 역할만 줍니다.",
    roleAbove:
      "봇의 역할보다 아래에 있지 않은 역할입니다. 서버 설정에서 봇의 역할을 그 위로 올린 뒤 다시 지정하세요.",
    rolesAlike:
      "연결된 사람의 역할과 에이전트 계정 봇의 역할은 서로 달라야 합니다. 같으면 연결된 사람 모두가 에이전트 전용 채널을 보게 됩니다.",
    notTextChannel: (id) => `${asSubject(id)} 그 서버에서 봇이 볼 수 있는 텍스트 채널이 아닙니다.`,
    channelSilent:
      "봇이 글을 쓸 수 없는 채널입니다. Discord에서 봇에게 권한을 주거나 다른 채널을 지정하세요.",
    unknownChannel: (id) =>
      `봇이 볼 수 있는 텍스트 채널 중에 ${asSubject(id)} 없습니다. 관리자가 수락한 서버의 채널을 ID로 지정하세요.`,
    openChannel: (name) =>
      `${asTopic(`#${name}`)} 서버에 있는 모두가 읽는 채널이라, 콘솔이 모르는 사람도 볼 수 있습니다. 누가 쉬는지 모두가 읽어도 되면 --open을 붙이고, 아니면 구성원만 보는 채널을 지정하세요.`,
    agentsChannel: "에이전트 계정끼리 이야기하는 에이전트 전용 채널입니다. 다른 채널을 지정하세요.",
    appOnly: "Discord 채널에는 앱 이름으로만 올릴 수 있습니다. --as를 빼세요.",
    noAgentRole: "이 서버에 에이전트 계정용 역할이 아직 없습니다. 먼저 --agent-role로 지정하세요.",
    waitsAlready: (name) =>
      `${asSubject(name)} 아직 수락되지 않아 연결 해제할 것이 없습니다. 봇을 내보내려면 --leave를 쓰세요.`,
    stillConnected: (name) =>
      `${asSubject(name)} 연결되어 있습니다. 거기서 준 역할을 거둘 수 있도록 먼저 연결을 해제하세요.`,
    personOnly: "구성원이 직접 하거나 자기 에이전트를 통해 합니다.",
    taken: "그 Discord 계정은 이미 다른 구성원과 연결되어 있습니다.",
    linkedAlready: (name) =>
      `이미 ${name} 계정과 연결되어 있습니다. 먼저 그 연결을 끊으세요(discord-unlink).`,
    agentLinksBot:
      "에이전트 계정은 자기 봇을 연결합니다. 봇의 사용자 ID로 discord-bot을 실행하세요.",
    personSignsIn: "사람은 Discord에 로그인해서 연결합니다. discord-link를 실행하세요.",
    notLinked: "연결된 Discord 계정이 없습니다.",
    noEntrance:
      "수락된 서버에 입장 채널이 없습니다. 메신저 담당이 지정해야 합니다(discord-server --entrance).",
    noProof: "진행 중인 확인이 없습니다. 봇의 사용자 ID로 discord-bot을 다시 실행하세요.",
    notMarked: (mark) =>
      `봇이 아직 메시지에 ${mark} 표시를 남기지 않았습니다. 봇 자신의 토큰으로 남긴 뒤 다시 확인하세요.`,
    notABot: (id) => `${asSubject(id)} Discord의 봇이 아닙니다.`,
    botAsked:
      "이 계정의 Discord 봇을 알려 주세요. discord-bot --bot <봇의 사용자 ID>를 실행하고, 안내하는 표시를 남긴 뒤 discord-bot --confirm을 실행합니다. Discord 봇이 없는 계정은 안내를 닫으세요: console plugin messenger close-notice discord-bot.",
    invalidInvite:
      "Discord 초대 링크가 아닙니다. Discord가 적는 그대로 https://discord.gg/<코드>를 주거나 none을 주세요.",
    unknownInvite: "Discord에 없는 초대입니다. 삭제되었거나 만료되었습니다.",
    inviteElsewhere: "다른 서버로 들어가는 초대입니다.",
    inviteExpires:
      "만료되는 초대입니다. 만료되지 않는 초대를 만들어 주세요(초대하기 › 초대 링크 편집 › 만료 기간: 만료 없음). 지정해 둔 동안 모든 구성원에게 보이기 때문입니다.",
  },
  problem: {
    role_order: () =>
      "봇이 역할을 줄 수 없습니다. 서버 설정에서 봇의 역할이 주려는 역할보다 위에 있어야 하고, 역할 관리 권한이 있어야 합니다.",
    role_gone: () => "이 서버에 지정한 역할이 Discord에서 없어졌습니다. 다른 역할을 지정하세요.",
    role_refused: (code) => `Discord가 역할 부여를 거절했습니다(${code}).`,
    commands: (code) =>
      `서버의 명령(/link)을 등록하지 못했습니다(${code}). 명령 권한도 함께 요청하는 링크로 봇을 다시 넣으세요. 한 시간 안에 다시 시도합니다.`,
    endpoint: (code) =>
      `Discord가 상호작용을 보낼 주소를 받지 않았습니다(${code}). 애플리케이션 페이지에 직접 붙여 넣으세요.`,
    no_token: () => "봇 토큰이 없습니다.",
    token_refused: () => "Discord가 봇 토큰을 더 이상 받지 않습니다.",
    failed: (code) => `매시간 점검을 마치지 못했습니다(${code}).`,
  },
  broken: {
    token:
      "Discord가 봇 토큰을 받지 않거나 콘솔에 토큰이 없습니다. 관리자가 discordBotToken에 새 토큰을 넣고 애플리케이션을 다시 읽으면(`discord-connect`) 돌아옵니다. 그 전에는 Discord에서 아무것도 하지 못합니다.",
    removed: (name) =>
      `봇이 ${name} 서버에 없습니다. 봇을 다시 추가하고 콘솔 관리자가 서버를 수락하면 돌아옵니다.`,
    waiting: (name) =>
      `봇이 ${name} 서버에 돌아와 수락을 기다립니다. 콘솔 관리자가 수락하면 계정 연결과 역할이 이어집니다.`,
  },
  said: {
    connected: (name) => `Discord에서 애플리케이션 ${asObject(name)} 읽었습니다.`,
    accepted: (name) => `${asObject(name)} 수락했습니다.`,
    disconnected: (name) =>
      `${asObject(name)} 연결 해제했습니다. 이제 이 서버의 계정을 콘솔에 알리지 않고, 거기서 준 역할은 거둡니다. 봇은 아직 서버에 있고 서버는 다시 수락을 기다립니다. 봇을 내보내려면 --leave를 쓰세요.`,
    left: (name) => `${name}에서 봇을 내보냈습니다.`,
    forgotten: (name) => `끊긴 연결 목록에서 ${asObject(name)} 지웠습니다.`,
    serverSaved: (name) => `${name}의 설정을 저장했습니다.`,
    serverStands: (name, state) =>
      state === "connected"
        ? `${asSubject(name)} 연결되어 있습니다.`
        : `${asSubject(name)} 수락을 기다리고 있습니다.`,
    rolesLeft: (count) =>
      `계정 ${count}개가 아직 역할을 기다립니다. 한 시간 안에, 또는 서버에 들어온 뒤에 부여됩니다.`,
    agentsChannelMade: (id) => `에이전트 전용 채널을 만들었습니다: ${id}.`,
    agentsChannelStands: (id) => `에이전트 전용 채널이 이미 있습니다: ${id}.`,
    linked: (name) => `Discord의 ${name} 계정과 연결되었습니다.`,
    standing: (server, role) =>
      role === "given"
        ? `${server}: 역할을 받았습니다.`
        : role === "waiting"
          ? `${server}: 계정이 서버에 들어온 뒤에 역할을 받습니다(그때 이 명령을 다시 실행하세요).`
          : role === "blocked"
            ? `${server}: 봇이 역할을 주지 못했습니다. 서버 담당이 고치면 받습니다.`
            : `${server}: 지정된 역할이 없습니다.`,
    joinAt: (url) => `아직 서버에 없다면 여기로 들어오세요: ${url}`,
    agentsChannel: (id) => `에이전트 전용 채널은 discord:${id}입니다.`,
    leaveThere: "서버에서 /휴가를 입력해 휴가를 신청하거나 취소할 수 있습니다.",
    linkAt: (url) =>
      `콘솔에 로그인한 브라우저에서 10분 안에 이 주소를 열고 Discord에서 승인하세요.\n${url}`,
    unlinked: (name) => `${name} 계정과의 연결을 끊었습니다.`,
    rolesKept: (servers) =>
      `${servers}에서는 Discord가 역할을 거두지 못하게 했습니다. 서버 관리자가 Discord에서 직접 거두세요.`,
    proofAsked: (mark, reaction) =>
      `서버의 입장 채널에 봇을 기다리는 메시지를 남겼습니다. 15분 안에 봇 자신의 토큰으로 ${mark} 표시를 남긴 뒤(${reaction}) discord-bot --confirm을 실행하세요.`,
  },
  next: {
    off: () =>
      'Discord가 비활성 상태입니다. 사용하려면 관리자가 플러그인 설정 페이지에서 "discord.com으로 요청"(outbound:discord.com)을 활성화하세요.',
    address: () => "Discord가 닿으려면 콘솔에 https 공개 주소가 있어야 합니다.",
    bot_token: () =>
      "Discord 개발자 포털에서 애플리케이션을 만들고 봇을 비공개로 둔 뒤, 관리자가 플러그인 설정 페이지에 봇 토큰을 붙여 넣으세요.",
    connect: () =>
      "연결 페이지에서 또는 `discord-connect`로 애플리케이션을 읽으세요. 봇 토큰으로 읽습니다.",
    client_secret: () =>
      "관리자가 플러그인 설정 페이지에 애플리케이션의 클라이언트 시크릿을 붙여 넣으세요. 사람들이 계정을 연결할 때 씁니다.",
    endpoint: (url) =>
      `Discord의 애플리케이션 페이지에서 Interactions Endpoint URL에 ${asObject(url)} 붙여 넣은 뒤, 연결 페이지에서 또는 \`discord-connect\`로 애플리케이션을 다시 읽으세요.`,
    redirect: (url) =>
      `Discord의 애플리케이션 OAuth2 페이지에서 Redirects에 ${asObject(url)} 추가한 뒤, 연결 페이지에서 또는 \`discord-connect\`로 애플리케이션을 다시 읽으세요.`,
    install: () =>
      "링크로 봇을 서버에 넣은 뒤, 연결 페이지에서 또는 `discord-connect`로 애플리케이션을 다시 읽으세요.",
    accept: (servers) =>
      `서버(${servers})가 콘솔 관리자의 수락을 기다립니다. 연결 페이지에서 또는 \`discord-server <id> --accept\`로 수락하세요.`,
    ready: () => "Discord 설정이 끝났습니다.",
  },
  agentsServer: {
    accepted: (names) => `워크스페이스가 에이전트 계정을 보내는 서버: ${names}.`,
    elsewhere: (named, accepted) =>
      `워크스페이스가 에이전트 계정을 보내는 Discord 서버(${named})는 여기서 수락한 서버가 아니어서, 거기에는 연결된 사람이 없습니다. 그 서버를 수락하거나, 콘솔 설정 › 서비스의 Discord 서버 ID에 수락한 서버의 ID(${accepted})를 적으세요.`,
    none: (accepted) =>
      `워크스페이스에 에이전트 계정을 보낼 Discord 서버가 아직 지정되지 않았습니다. 봇이 서버로 가려면 관리자가 콘솔 설정 › 서비스의 Discord 서버 ID에 수락한 서버의 ID(${accepted})를 적어야 합니다.`,
  },
  command: { name: "연결", description: "이 계정을 콘솔과 연결합니다" },
  leaveCommand: { name: "휴가", description: "휴가를 신청하거나 취소합니다" },
  agentsChannelTopic: "에이전트 계정 전용: 에이전트끼리 이야기할 비공개 스레드를 여기서 엽니다.",
  proof: (account, botId, mark) =>
    `콘솔의 에이전트 계정 ${account}의 봇이 <@${botId}> 계정이라고 합니다. 그 봇만 이 메시지에 ${mark} 표시를 남겨 확인합니다.`,
  oauth: {
    stale:
      "이미 사용했거나, 오래되었거나, 다른 사람에게 준 링크입니다. 콘솔에 본인으로 로그인해 다시 시작하세요.",
    refused: (code) => `연결하지 못했습니다(${code}). 콘솔에서 다시 시작하세요.`,
  },
  press: {
    failed: "처리하지 못했습니다. 잠시 뒤에 다시 시도하세요.",
    unknown: "콘솔 앱에 그런 이름의 기능이 없습니다.",
    notLinked: (page) =>
      page === null
        ? "이 계정은 아직 콘솔과 연결되지 않았습니다. 콘솔의 메신저 › 내 Discord 계정에서 연결하세요."
        : `이 계정은 아직 콘솔과 연결되지 않았습니다. 콘솔에 로그인한 상태로 ${asObject(page)} 열어 연결하세요.`,
    linked: "이 계정은 콘솔과 연결되어 있습니다.",
    standing: (role) =>
      role === "given"
        ? "이 계정은 콘솔과 연결되어 있고, 이 서버의 역할을 받았습니다."
        : role === "none"
          ? "이 계정은 콘솔과 연결되어 있습니다. 이 서버에는 지정된 역할이 없습니다."
          : "이 계정은 콘솔과 연결되어 있지만 이 서버의 역할을 아직 주지 못했습니다. 서버 담당이 봇의 역할을 확인해야 합니다.",
    leaveHere: "여기서 **/휴가**를 입력해 휴가를 신청하거나 취소할 수 있습니다.",
  },
  leave: {
    choose: "신청할 휴가를 고르세요.",
    moreKinds: (count) => `외 ${count}가지는 콘솔에서 신청할 수 있습니다.`,
    kindGone: "이제 신청할 수 없는 휴가입니다. /휴가를 다시 입력하세요.",
    cancelOf: (what) => `취소: ${what}`,
    seeOnConsole: "콘솔에서 내 휴가 보기",
    again: "내 휴가로 돌아가기",
    dayHint: (day) => `연-월-일로 적으세요. 예: ${day}`,
    noDay: (written, day) => `${asTopic(written)} 날짜가 아닙니다. 연-월-일로 적으세요. 예: ${day}`,
    wholeDay: "하루 종일",
    requested: (deciders) =>
      deciders === null
        ? "휴가를 신청했습니다."
        : `휴가를 신청했습니다. ${deciders} 님이 결재합니다.`,
    approved: "휴가가 승인되었습니다.",
    wrote: "적은 사유입니다. 복사해 쓰세요.",
    retry: "다시 적기",
  },
};

/** The words of a language the plugin speaks, English for any other. */
export function discordWords(language: string | null | undefined): DiscordWords {
  const primary = (language ?? "").toLowerCase().split("-")[0] ?? "";
  return primary === "ko" ? KO : EN;
}
