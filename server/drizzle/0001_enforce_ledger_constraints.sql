CREATE UNIQUE INDEX `categories_id_kind_unique` ON `categories` (`id`,`kind`);
--> statement-breakpoint
CREATE TABLE `__new_accounts` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`opening_balance_cents` integer DEFAULT 0 NOT NULL,
	`opened_on` text NOT NULL,
	CONSTRAINT "accounts_opening_balance_integer" CHECK(typeof("__new_accounts"."opening_balance_cents") = 'integer')
);
--> statement-breakpoint
INSERT INTO `__new_accounts`("id", "name", "type", "opening_balance_cents", "opened_on") SELECT "id", "name", "type", "opening_balance_cents", "opened_on" FROM `accounts`;
--> statement-breakpoint
-- Stage the parent table first so all copied transactions are checked against the new constraints.
CREATE TABLE `__new_transactions` (
	`id` integer PRIMARY KEY NOT NULL,
	`booked_on` text NOT NULL,
	`kind` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`from_account_id` integer,
	`to_account_id` integer,
	`category_id` integer,
	`note` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`from_account_id`) REFERENCES `__new_accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`to_account_id`) REFERENCES `__new_accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`category_id`,`kind`) REFERENCES `categories`(`id`,`kind`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "transactions_positive_amount" CHECK(typeof("__new_transactions"."amount_cents") = 'integer' AND "__new_transactions"."amount_cents" > 0),
	CONSTRAINT "transactions_accounts_by_kind" CHECK(
    ("__new_transactions"."kind" = 'income' AND "__new_transactions"."from_account_id" IS NULL AND "__new_transactions"."to_account_id" IS NOT NULL AND "__new_transactions"."category_id" IS NOT NULL)
    OR ("__new_transactions"."kind" = 'expense' AND "__new_transactions"."from_account_id" IS NOT NULL AND "__new_transactions"."to_account_id" IS NULL AND "__new_transactions"."category_id" IS NOT NULL)
    OR ("__new_transactions"."kind" = 'transfer' AND "__new_transactions"."from_account_id" IS NOT NULL AND "__new_transactions"."to_account_id" IS NOT NULL
      AND "__new_transactions"."from_account_id" <> "__new_transactions"."to_account_id" AND "__new_transactions"."category_id" IS NULL)
  )
);
--> statement-breakpoint
INSERT INTO `__new_transactions`("id", "booked_on", "kind", "amount_cents", "from_account_id", "to_account_id", "category_id", "note", "created_at") SELECT "id", "booked_on", "kind", "amount_cents", "from_account_id", "to_account_id", "category_id", "note", "created_at" FROM `transactions`;
--> statement-breakpoint
DROP TABLE `transactions`;
--> statement-breakpoint
DROP TABLE `accounts`;
--> statement-breakpoint
ALTER TABLE `__new_accounts` RENAME TO `accounts`;
--> statement-breakpoint
ALTER TABLE `__new_transactions` RENAME TO `transactions`;
--> statement-breakpoint
CREATE INDEX `transactions_booked_on_id_idx` ON `transactions` (`booked_on`,`id`);
