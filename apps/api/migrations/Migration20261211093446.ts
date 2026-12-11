import { Migration } from '@mikro-orm/migrations';

export class Migration20261211093446 extends Migration {

  override name = 'Migration20261211093446';

  override up(): void | Promise<void> {
    this.addSql(`create table "aiUsage" ("id" uuid not null, "scenario" varchar(255) not null, "chatId" varchar(255) null, "runId" varchar(255) null, "evalSource" varchar(255) null, "model" varchar(255) not null, "inputTokens" int not null default 0, "outputTokens" int not null default 0, "costUsd" double precision not null default 0, "createdAt" timestamptz not null, primary key ("id"));`);
    this.addSql(`create index "aiUsage_scenario_createdAt_index" on "aiUsage" ("scenario", "createdAt");`);
    this.addSql(`create index "aiUsage_chatId_createdAt_index" on "aiUsage" ("chatId", "createdAt");`);

    this.addSql(`create table "chat" ("id" uuid not null, "telegramId" varchar(255) not null, "username" varchar(255) null, "firstName" varchar(255) null, "draft" jsonb null, "lastMessageAt" timestamptz not null, "createdAt" timestamptz not null, "updatedAt" timestamptz not null, primary key ("id"));`);
    this.addSql(`alter table "chat" add constraint "chat_telegramId_unique" unique ("telegramId");`);

    this.addSql(`create table "evalResult" ("id" uuid not null, "runId" varchar(255) not null, "caseId" varchar(255) not null, "group" varchar(255) not null, "title" varchar(255) not null, "expect" text not null, "transcript" jsonb not null, "sandbox" jsonb not null, "passed" boolean not null, "checkFailures" jsonb not null, "judgePassed" boolean null, "judgeReason" text not null, "costUsd" double precision not null default 0, "botCostUsd" double precision not null default 0, "createdAt" timestamptz not null, primary key ("id"));`);
    this.addSql(`create index "evalResult_runId_index" on "evalResult" ("runId");`);

    this.addSql(`create table "evalRun" ("id" uuid not null, "model" varchar(255) not null, "provider" varchar(255) not null, "judgeModel" varchar(255) not null, "source" varchar(255) not null, "status" varchar(255) not null, "passed" int not null default 0, "total" int not null default 0, "costUsd" double precision not null default 0, "botCostUsd" double precision not null default 0, "error" text null, "startedAt" timestamptz not null, "finishedAt" timestamptz null, primary key ("id"));`);

    this.addSql(`create table "lead" ("id" uuid not null, "chatId" varchar(255) not null, "name" varchar(255) not null, "phone" varchar(255) not null, "items" jsonb not null, "itemsText" varchar(255) not null, "summary" varchar(255) not null, "note" text null, "createdAt" timestamptz not null, primary key ("id"));`);
    this.addSql(`create index "lead_chatId_index" on "lead" ("chatId");`);

    this.addSql(`create table "managerItem" ("id" uuid not null, "chatId" varchar(255) not null, "messageId" varchar(255) null, "reason" varchar(255) not null, "quote" text not null, "botReply" text not null, "detail" text null, "createdAt" timestamptz not null, primary key ("id"));`);
    this.addSql(`create index "managerItem_chatId_index" on "managerItem" ("chatId");`);

    this.addSql(`create table "message" ("id" uuid not null, "chatId" varchar(255) not null, "role" varchar(255) not null, "text" text not null, "replaced" boolean not null default false, "replacedDetail" text null, "originalText" text null, "model" varchar(255) null, "inputTokens" int not null default 0, "outputTokens" int not null default 0, "costUsd" double precision not null default 0, "createdAt" timestamptz not null, primary key ("id"));`);
    this.addSql(`create index "message_chatId_index" on "message" ("chatId");`);
    this.addSql(`create index "message_chatId_createdAt_index" on "message" ("chatId", "createdAt");`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "aiUsage" cascade;`);
    this.addSql(`drop table if exists "chat" cascade;`);
    this.addSql(`drop table if exists "evalResult" cascade;`);
    this.addSql(`drop table if exists "evalRun" cascade;`);
    this.addSql(`drop table if exists "lead" cascade;`);
    this.addSql(`drop table if exists "managerItem" cascade;`);
    this.addSql(`drop table if exists "message" cascade;`);
  }

}
