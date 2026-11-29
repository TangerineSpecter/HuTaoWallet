CREATE TABLE `accounts` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`opening_balance_cents` integer DEFAULT 0 NOT NULL,
	`opened_on` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `categories` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categories_kind_name_unique` ON `categories` (`kind`,`name`);--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` integer PRIMARY KEY NOT NULL,
	`booked_on` text NOT NULL,
	`kind` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`from_account_id` integer,
	`to_account_id` integer,
	`category_id` integer,
	`note` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`from_account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`to_account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "transactions_positive_amount" CHECK(typeof("transactions"."amount_cents") = 'integer' AND "transactions"."amount_cents" > 0),
	CONSTRAINT "transactions_accounts_by_kind" CHECK(
    ("transactions"."kind" = 'income' AND "transactions"."from_account_id" IS NULL AND "transactions"."to_account_id" IS NOT NULL AND "transactions"."category_id" IS NOT NULL)
    OR ("transactions"."kind" = 'expense' AND "transactions"."from_account_id" IS NOT NULL AND "transactions"."to_account_id" IS NULL AND "transactions"."category_id" IS NOT NULL)
    OR ("transactions"."kind" = 'transfer' AND "transactions"."from_account_id" IS NOT NULL AND "transactions"."to_account_id" IS NOT NULL
      AND "transactions"."from_account_id" <> "transactions"."to_account_id" AND "transactions"."category_id" IS NULL)
  )
);
--> statement-breakpoint
CREATE INDEX `transactions_booked_on_id_idx` ON `transactions` (`booked_on`,`id`);