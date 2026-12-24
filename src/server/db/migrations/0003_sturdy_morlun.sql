CREATE TABLE `ai_calls` (
	`id` char(36) NOT NULL,
	`kind` enum('chat','card') NOT NULL,
	`model` varchar(60) NOT NULL,
	`status` enum('open','done','free','unknown') NOT NULL DEFAULT 'open',
	`reserved_micro_usd` bigint NOT NULL,
	`cost_micro_usd` bigint,
	`input_tokens` int,
	`output_tokens` int,
	`created_at` datetime NOT NULL,
	`lease_until` datetime NOT NULL,
	CONSTRAINT `ai_calls_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ai_counters` (
	`counter_key` varchar(120) NOT NULL,
	`value` bigint NOT NULL DEFAULT 0,
	`expires_at` datetime NOT NULL,
	CONSTRAINT `ai_counters_counter_key` PRIMARY KEY(`counter_key`)
);
--> statement-breakpoint
CREATE INDEX `ai_calls_running` ON `ai_calls` (`status`,`lease_until`);--> statement-breakpoint
CREATE INDEX `ai_calls_date` ON `ai_calls` (`created_at`);--> statement-breakpoint
CREATE INDEX `ai_counters_expiry` ON `ai_counters` (`expires_at`);