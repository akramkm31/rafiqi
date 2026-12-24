CREATE TABLE `stored_collections` (
	`name` varchar(40) NOT NULL,
	`version` bigint NOT NULL,
	CONSTRAINT `stored_collections_name` PRIMARY KEY(`name`)
);
--> statement-breakpoint
CREATE TABLE `stored_records` (
	`collection` varchar(40) NOT NULL,
	`list` varchar(40) NOT NULL,
	`id` varchar(64) NOT NULL,
	`seq` bigint NOT NULL,
	`data` mediumtext NOT NULL,
	CONSTRAINT `stored_records_collection_list_id_pk` PRIMARY KEY(`collection`,`list`,`id`)
);
--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `totp_secret` varchar(255);--> statement-breakpoint
ALTER TABLE `tickets` MODIFY COLUMN `sender_name` varchar(600);--> statement-breakpoint
ALTER TABLE `tickets` MODIFY COLUMN `contact` varchar(800);--> statement-breakpoint
CREATE INDEX `stored_records_order` ON `stored_records` (`collection`,`seq`);