CREATE TABLE `ticket_messages` (
	`id` char(36) NOT NULL,
	`ticket_id` char(36) NOT NULL,
	`from_team` boolean NOT NULL,
	`author_id` char(36),
	`body` text NOT NULL,
	`created_at` datetime NOT NULL,
	`updated_at` datetime NOT NULL,
	CONSTRAINT `ticket_messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tickets` (
	`id` char(36) NOT NULL,
	`kind` enum('help','obstacle','harassment') NOT NULL,
	`category` varchar(24) NOT NULL,
	`status` enum('sent','read','answered','closed') NOT NULL DEFAULT 'sent',
	`urgent` boolean NOT NULL DEFAULT false,
	`sender_name` varchar(80),
	`contact` varchar(120),
	`lang` enum('fr','ar','en') NOT NULL,
	`access_token_hash` char(64) NOT NULL,
	`created_at` datetime NOT NULL,
	`updated_at` datetime NOT NULL,
	CONSTRAINT `tickets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `totp_secret` varchar(64);--> statement-breakpoint
ALTER TABLE `users` ADD `totp_last_step` int;--> statement-breakpoint
ALTER TABLE `ticket_messages` ADD CONSTRAINT `ticket_messages_ticket_id_tickets_id_fk` FOREIGN KEY (`ticket_id`) REFERENCES `tickets`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `ticket_messages_ticket` ON `ticket_messages` (`ticket_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `tickets_queue` ON `tickets` (`status`,`urgent`,`created_at`);