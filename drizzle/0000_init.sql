CREATE TABLE `cases` (
	`number` integer PRIMARY KEY NOT NULL,
	`item_number` integer NOT NULL,
	`status` text DEFAULT 'new' NOT NULL,
	`owner` text,
	FOREIGN KEY (`item_number`) REFERENCES `feedback_items`(`number`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "cases_status_ck" CHECK(status IN ('new', 'in_progress', 'resolved')),
	CONSTRAINT "cases_owner_ck" CHECK(owner IS NULL OR owner IN ('Maya Chen', 'Ravi Menon', 'Claire Dubois', 'Jonas Berg'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `cases_item_number_unique` ON `cases` (`item_number`);--> statement-breakpoint
CREATE TABLE `feedback_items` (
	`number` integer PRIMARY KEY NOT NULL,
	`submission_id` text NOT NULL,
	`arrived_at` integer NOT NULL,
	`message` text NOT NULL,
	`customer_name` text NOT NULL,
	`customer_email` text NOT NULL,
	`rating` integer,
	`channel` text,
	`theme` text NOT NULL,
	`theme_evidence` text NOT NULL,
	`sentiment` text NOT NULL,
	`sentiment_evidence` text NOT NULL,
	`urgency` text NOT NULL,
	`urgency_evidence` text NOT NULL,
	`action` text NOT NULL,
	`action_rule` integer NOT NULL,
	`action_reason` text NOT NULL,
	CONSTRAINT "feedback_items_rating_ck" CHECK(rating IS NULL OR rating BETWEEN 1 AND 5),
	CONSTRAINT "feedback_items_channel_ck" CHECK(channel IS NULL OR channel IN ('web', 'email', 'phone', 'chat')),
	CONSTRAINT "feedback_items_theme_ck" CHECK(theme IN ('billing', 'delivery', 'product_quality', 'support', 'website')),
	CONSTRAINT "feedback_items_sentiment_ck" CHECK(sentiment IN ('positive', 'neutral', 'negative')),
	CONSTRAINT "feedback_items_urgency_ck" CHECK(urgency IN ('low', 'medium', 'high')),
	CONSTRAINT "feedback_items_action_ck" CHECK(action IN ('open_case', 'escalate', 'thank_you', 'no_action')),
	CONSTRAINT "feedback_items_rule_ck" CHECK(action_rule BETWEEN 1 AND 6)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `feedback_items_submission_id_unique` ON `feedback_items` (`submission_id`);--> statement-breakpoint
CREATE INDEX `feedback_items_arrived_idx` ON `feedback_items` (`arrived_at`,`number`);--> statement-breakpoint
CREATE TABLE `meta` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL
);
