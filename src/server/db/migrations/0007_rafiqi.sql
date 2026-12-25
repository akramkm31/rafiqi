CREATE TABLE `rafiqi_actions` (
	`id` char(36) NOT NULL,
	`user_id` char(36) NOT NULL,
	`conversation_id` char(36),
	`send_key` varchar(64) NOT NULL,
	`type` varchar(40) NOT NULL,
	`level` tinyint NOT NULL,
	`params` mediumtext NOT NULL,
	`status` enum('pending','confirmed','executing','executed','refused','expired','cancelled') NOT NULL DEFAULT 'pending',
	`result` mediumtext,
	`created_at` datetime NOT NULL,
	`expires_at` datetime NOT NULL,
	`confirmed_at` datetime,
	`executed_at` datetime,
	CONSTRAINT `rafiqi_actions_id` PRIMARY KEY(`id`),
	CONSTRAINT `rafiqi_actions_once` UNIQUE(`user_id`,`send_key`)
);
--> statement-breakpoint
CREATE TABLE `rafiqi_conversations` (
	`id` char(36) NOT NULL,
	`user_id` char(36) NOT NULL,
	`channel` enum('text','voice') NOT NULL,
	`lang` enum('fr','ar','en') NOT NULL,
	`started_at` datetime NOT NULL,
	`last_at` datetime NOT NULL,
	CONSTRAINT `rafiqi_conversations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `rafiqi_messages` (
	`id` char(36) NOT NULL,
	`conversation_id` char(36) NOT NULL,
	`seq` int NOT NULL,
	`role` enum('user','assistant') NOT NULL,
	`content` mediumtext,
	`filtered` boolean NOT NULL DEFAULT false,
	`tools_used` varchar(400) NOT NULL DEFAULT '',
	`tokens_in` int NOT NULL DEFAULT 0,
	`tokens_out` int NOT NULL DEFAULT 0,
	`created_at` datetime NOT NULL,
	CONSTRAINT `rafiqi_messages_id` PRIMARY KEY(`id`),
	CONSTRAINT `rafiqi_messages_place` UNIQUE(`conversation_id`,`seq`)
);
--> statement-breakpoint
CREATE TABLE `rafiqi_student_state` (
	`user_id` char(36) NOT NULL,
	`data` mediumtext NOT NULL,
	`updated_at` datetime NOT NULL,
	CONSTRAINT `rafiqi_student_state_user_id` PRIMARY KEY(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `rafiqi_usage` (
	`user_id` char(36) NOT NULL,
	`day` date NOT NULL,
	`messages` int NOT NULL DEFAULT 0,
	`tokens_in` int NOT NULL DEFAULT 0,
	`tokens_out` int NOT NULL DEFAULT 0,
	`cost_micro_usd` bigint NOT NULL DEFAULT 0,
	CONSTRAINT `rafiqi_usage_user_id_day_pk` PRIMARY KEY(`user_id`,`day`)
);
--> statement-breakpoint
ALTER TABLE `rafiqi_actions` ADD CONSTRAINT `rafiqi_actions_conversation_id_rafiqi_conversations_id_fk` FOREIGN KEY (`conversation_id`) REFERENCES `rafiqi_conversations`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `rafiqi_messages` ADD CONSTRAINT `rafiqi_messages_conversation_id_rafiqi_conversations_id_fk` FOREIGN KEY (`conversation_id`) REFERENCES `rafiqi_conversations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `rafiqi_actions_age` ON `rafiqi_actions` (`created_at`);--> statement-breakpoint
CREATE INDEX `rafiqi_conversations_owner` ON `rafiqi_conversations` (`user_id`,`last_at`);--> statement-breakpoint
CREATE INDEX `rafiqi_conversations_age` ON `rafiqi_conversations` (`last_at`);--> statement-breakpoint
CREATE INDEX `rafiqi_usage_day` ON `rafiqi_usage` (`day`);