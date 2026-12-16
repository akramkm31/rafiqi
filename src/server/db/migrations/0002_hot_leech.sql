CREATE TABLE `offers` (
	`id` char(36) NOT NULL,
	`ticket_id` char(36) NOT NULL,
	`category` varchar(24) NOT NULL,
	`title` varchar(120) NOT NULL,
	`description` text NOT NULL,
	`city` varchar(60) NOT NULL,
	`price` varchar(60),
	`contact` varchar(120) NOT NULL,
	`status` enum('draft','published','archived') NOT NULL DEFAULT 'draft',
	`source` varchar(255),
	`verified_at` datetime,
	`verified_by` char(36),
	`recheck_at` datetime,
	`created_at` datetime NOT NULL,
	`updated_at` datetime NOT NULL,
	CONSTRAINT `offers_id` PRIMARY KEY(`id`),
	CONSTRAINT `offers_ticket_id_unique` UNIQUE(`ticket_id`)
);
--> statement-breakpoint
ALTER TABLE `offers` ADD CONSTRAINT `offers_ticket_id_tickets_id_fk` FOREIGN KEY (`ticket_id`) REFERENCES `tickets`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `offers_public` ON `offers` (`status`,`recheck_at`);