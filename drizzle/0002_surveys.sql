CREATE TABLE `survey_answers` (
	`response_number` integer NOT NULL,
	`question_number` integer NOT NULL,
	`rating` integer,
	`option_number` integer,
	`text` text,
	PRIMARY KEY(`response_number`, `question_number`),
	FOREIGN KEY (`response_number`) REFERENCES `survey_responses`(`number`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`question_number`) REFERENCES `survey_questions`(`number`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`option_number`) REFERENCES `survey_options`(`number`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `survey_options` (
	`number` integer PRIMARY KEY NOT NULL,
	`question_number` integer NOT NULL,
	`position` integer NOT NULL,
	`text` text NOT NULL,
	`points` integer NOT NULL,
	FOREIGN KEY (`question_number`) REFERENCES `survey_questions`(`number`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "survey_options_points_ck" CHECK(points BETWEEN -100 AND 100)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `survey_options_position_uq` ON `survey_options` (`question_number`,`position`);--> statement-breakpoint
CREATE TABLE `survey_questions` (
	`number` integer PRIMARY KEY NOT NULL,
	`survey_number` integer NOT NULL,
	`position` integer NOT NULL,
	`text` text NOT NULL,
	`answer_type` text NOT NULL,
	FOREIGN KEY (`survey_number`) REFERENCES `surveys`(`number`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "survey_questions_answer_type_ck" CHECK(answer_type IN ('scale_0_10', 'scale_1_5', 'single_choice', 'short_answer', 'long_answer'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `survey_questions_position_uq` ON `survey_questions` (`survey_number`,`position`);--> statement-breakpoint
CREATE TABLE `survey_responses` (
	`number` integer PRIMARY KEY NOT NULL,
	`send_number` integer NOT NULL,
	`arrived_at` integer NOT NULL,
	`score` integer NOT NULL,
	`comment` text,
	`follow_up_item_number` integer,
	FOREIGN KEY (`send_number`) REFERENCES `survey_sends`(`number`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`follow_up_item_number`) REFERENCES `feedback_items`(`number`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `survey_responses_send_number_unique` ON `survey_responses` (`send_number`);--> statement-breakpoint
CREATE UNIQUE INDEX `survey_responses_follow_up_item_number_unique` ON `survey_responses` (`follow_up_item_number`);--> statement-breakpoint
CREATE INDEX `survey_responses_arrived_idx` ON `survey_responses` (`arrived_at`,`number`);--> statement-breakpoint
CREATE TABLE `survey_sends` (
	`number` integer PRIMARY KEY NOT NULL,
	`survey_number` integer NOT NULL,
	`case_number` integer,
	`token` text,
	`sent_at` integer NOT NULL,
	`customer_name` text NOT NULL,
	`customer_email` text NOT NULL,
	`channel` text,
	FOREIGN KEY (`survey_number`) REFERENCES `surveys`(`number`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`case_number`) REFERENCES `cases`(`number`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "survey_sends_channel_ck" CHECK(channel IS NULL OR channel IN ('web', 'email', 'phone', 'chat')),
	CONSTRAINT "survey_sends_link_ck" CHECK((case_number IS NULL) = (token IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `survey_sends_case_number_unique` ON `survey_sends` (`case_number`);--> statement-breakpoint
CREATE UNIQUE INDEX `survey_sends_token_unique` ON `survey_sends` (`token`);--> statement-breakpoint
CREATE INDEX `survey_sends_sent_idx` ON `survey_sends` (`sent_at`,`number`);--> statement-breakpoint
CREATE INDEX `survey_sends_survey_idx` ON `survey_sends` (`survey_number`);--> statement-breakpoint
CREATE TABLE `survey_settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`enabled` integer NOT NULL,
	`survey_number` integer NOT NULL,
	`recommend_low` integer NOT NULL,
	`satisfaction_low` integer NOT NULL,
	`ease_low` integer NOT NULL,
	FOREIGN KEY (`survey_number`) REFERENCES `surveys`(`number`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "survey_settings_one_row_ck" CHECK(id = 1),
	CONSTRAINT "survey_settings_recommend_low_ck" CHECK(recommend_low BETWEEN 0 AND 10),
	CONSTRAINT "survey_settings_satisfaction_low_ck" CHECK(satisfaction_low BETWEEN 1 AND 5),
	CONSTRAINT "survey_settings_ease_low_ck" CHECK(ease_low BETWEEN 1 AND 5)
);
--> statement-breakpoint
CREATE TABLE `surveys` (
	`number` integer PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "surveys_kind_ck" CHECK(kind IN ('recommend', 'satisfaction', 'ease', 'custom'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `surveys_stock_kind_uq` ON `surveys` (`kind`) WHERE kind <> 'custom';--> statement-breakpoint
INSERT INTO `surveys` (`number`, `name`, `kind`, `updated_at`) VALUES
  (1, 'Recommend score (NPS)', 'recommend', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  (2, 'Satisfaction (CSAT)', 'satisfaction', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  (3, 'Ease (CES)', 'ease', CAST(strftime('%s', 'now') AS INTEGER) * 1000);
--> statement-breakpoint
INSERT INTO `survey_questions` (`number`, `survey_number`, `position`, `text`, `answer_type`) VALUES
  (1, 1, 1, 'On a scale of zero to ten, how likely are you to recommend us to a friend or colleague?', 'scale_0_10'),
  (2, 2, 1, 'How would you rate your satisfaction with our service?', 'scale_1_5'),
  (3, 3, 1, 'How easy was it for you to solve your issue?', 'scale_1_5');
--> statement-breakpoint
INSERT INTO `survey_settings` (`id`, `enabled`, `survey_number`, `recommend_low`, `satisfaction_low`, `ease_low`) VALUES
  (1, 0, 1, 6, 2, 2);
