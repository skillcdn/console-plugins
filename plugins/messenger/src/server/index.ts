// The server module of the messenger: what the console runs in a thread of its own, reaching the
// console through `ctx` alone, and Slack through `ctx.fetch` with the secrets the console holds.
// The app, its workspaces, the matching and the routes are the role holders' commands and queries;
// Slack's presses come in at the endpoint `slack` and an installation's return at `slack-oauth`; HR's
// events, HR's lifecycle and the people's changes come in at the hooks; the jobs keep the token,
// the manifest and the matching current. Discord stands beside it, in `discord/`, where an
// administrator turned it on: its application, its servers and the links to its accounts, what is
// typed at it at the endpoint `discord` and a sign-in's return at `discord-oauth` (ADR-0033). Everything imported here is bundled into
// dist/server/index.js by the build; the pieces are exported by name for the tests.
import { definePlugin } from "@skillcdn/console/plugin";
import { activity } from "./activity.js";
import { collections } from "./collections.js";
import { connect, disconnect, install, status, test, workspace } from "./connection.js";
import { discordConnect, discordStatus } from "./discord/app.js";
import { discordChoices } from "./discord/choices.js";
import { discordEndpoint } from "./discord/interactions.js";
import {
  discordAccount,
  discordBot,
  discordLink,
  discordPeople,
  discordUnlink,
} from "./discord/links.js";
import { discordOauthEndpoint } from "./discord/oauth.js";
import { discordServer } from "./discord/servers.js";
import { hooks } from "./hooks.js";
import { jobs } from "./jobs.js";
import { match, people } from "./matching.js";
import { notices, notify, projectNotices } from "./notices.js";
import { slackOauthEndpoint } from "./oauth.js";
import { channels, route, routesQuery, unroute } from "./routes.js";
import { slackEndpoint } from "./slack/interactions.js";
import { upgrades } from "./upgrades.js";

export { activity } from "./activity.js";
export {
  apps,
  collections,
  connections,
  deliveries,
  links,
  preferences,
  routes,
  threads,
  waiting,
} from "./collections.js";
export {
  connect,
  disconnect,
  install,
  keepConnection,
  keepManifest,
  removeWorkspace,
  renewConfigToken,
  status,
  test,
  workspace,
} from "./connection.js";
export { discordConnect, discordStatus, keepApp } from "./discord/app.js";
export { discordChoices } from "./discord/choices.js";
export { discordEndpoint } from "./discord/interactions.js";
export { keepDiscord } from "./discord/keep.js";
export {
  discordAccount,
  discordBot,
  discordLink,
  discordPeople,
  discordUnlink,
  onPersonGone,
} from "./discord/links.js";
export { discordOauthEndpoint } from "./discord/oauth.js";
export {
  discordApps,
  discordLinks,
  discordProofs,
  discordServers,
  discordStates,
} from "./discord/records.js";
export { rolesPass } from "./discord/roles.js";
export { discordServer, refreshServers } from "./discord/servers.js";
export { hooks, onLifecycle } from "./hooks.js";
export { HR_VERSIONS } from "./integrations/hr/contract.js";
export { LEAVE_EVENTS, onLeaveEvent } from "./integrations/hr/thread.js";
export { jobs, keep, match as matchJob } from "./jobs.js";
export { match, matchEveryone, matchOne, onPersonChanged, people } from "./matching.js";
export {
  clockIn,
  day,
  dueDay,
  NOTICE_OFF,
  notices,
  notify,
  OWN_WORK_EVENTS,
  onOwnWork,
  projectNotices,
  turnOff,
} from "./notices.js";
export { slackOauthEndpoint } from "./oauth.js";
export { channels, route, routesQuery, unroute } from "./routes.js";
export { slackEndpoint } from "./slack/interactions.js";
export { toVersion3, toVersion4, toVersion5, toVersion6, upgrades } from "./upgrades.js";

export default definePlugin({
  collections,
  commands: {
    "slack-connect": connect,
    "slack-install": install,
    "slack-disconnect": disconnect,
    "slack-workspace": workspace,
    "slack-test": test,
    "slack-match": match,
    route,
    unroute,
    notify,
    "discord-connect": discordConnect,
    "discord-server": discordServer,
    "discord-link": discordLink,
    "discord-unlink": discordUnlink,
    "discord-bot": discordBot,
  },
  queries: {
    "slack-status": status,
    "slack-people": people,
    routes: routesQuery,
    channels,
    activity,
    notices,
    "project-notices": projectNotices,
    "discord-status": discordStatus,
    "discord-choices": discordChoices,
    "discord-account": discordAccount,
    "discord-people": discordPeople,
  },
  endpoints: {
    slack: slackEndpoint,
    "slack-oauth": slackOauthEndpoint,
    discord: discordEndpoint,
    "discord-oauth": discordOauthEndpoint,
  },
  on: hooks,
  jobs,
  upgrades,
});
