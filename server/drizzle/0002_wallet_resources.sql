CREATE TABLE `exchange_rates` (
	`code` text PRIMARY KEY NOT NULL,
	`rate_to_cny` text NOT NULL,
	`quoted_on` text NOT NULL,
	`synced_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `wallet_resources` (
	`name` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	CONSTRAINT "wallet_resources_valid_json" CHECK(json_valid("wallet_resources"."value"))
);
--> statement-breakpoint
CREATE TABLE `wallet_version` (
	`id` integer PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	CONSTRAINT "wallet_version_singleton" CHECK("wallet_version"."id" = 1 AND "wallet_version"."revision" >= 0)
);
