CREATE TABLE `aliases` (
	`alias` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `aliases_slug` ON `aliases` (`slug`);--> statement-breakpoint
CREATE TABLE `entries` (
	`slug` text PRIMARY KEY NOT NULL,
	`entry_id` text NOT NULL,
	`rev` integer NOT NULL,
	`content` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`removed_at` text
);
--> statement-breakpoint
CREATE TABLE `rate_counters` (
	`key` text PRIMARY KEY NOT NULL,
	`window` integer NOT NULL,
	`n` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `rate_counters_window` ON `rate_counters` (`window`);--> statement-breakpoint
CREATE TABLE `revisions` (
	`slug` text NOT NULL,
	`rev` integer NOT NULL,
	`kind` text NOT NULL,
	`content` text,
	`submission_id` text,
	`note` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`slug`, `rev`)
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `submissions` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`slug` text NOT NULL,
	`base_rev` integer,
	`content` text NOT NULL,
	`note` text NOT NULL,
	`status` text NOT NULL,
	`reason` text,
	`result_rev` integer,
	`created_at` text NOT NULL,
	`decided_at` text
);
--> statement-breakpoint
CREATE INDEX `submissions_status_created_at` ON `submissions` (`status`,`created_at`);