-- Arabic needs utf8mb4; some servers default to latin1. Tables created afterwards inherit this.
ALTER DATABASE CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
--> statement-breakpoint
CREATE TABLE `access_needs` (
	`user_id` char(36) NOT NULL,
	`need` enum('mobility','sight','hearing','speech','invisible','chronic') NOT NULL,
	`created_at` datetime NOT NULL,
	`updated_at` datetime NOT NULL,
	CONSTRAINT `access_needs_user_id_need_pk` PRIMARY KEY(`user_id`,`need`)
);
--> statement-breakpoint
CREATE TABLE `consents` (
	`id` char(36) NOT NULL,
	`user_id` char(36) NOT NULL,
	`category` enum('profile','identity_document','health','disability','mood','location') NOT NULL,
	`policy_version` varchar(20) NOT NULL,
	`granted_at` datetime NOT NULL,
	`withdrawn_at` datetime,
	`created_at` datetime NOT NULL,
	`updated_at` datetime NOT NULL,
	CONSTRAINT `consents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `documents` (
	`id` char(36) NOT NULL,
	`verification_id` char(36) NOT NULL,
	`path` varchar(255) NOT NULL,
	`mime` varchar(80) NOT NULL,
	`size` int NOT NULL,
	`deleted_at` datetime,
	`created_at` datetime NOT NULL,
	`updated_at` datetime NOT NULL,
	CONSTRAINT `documents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `faculties` (
	`id` char(36) NOT NULL,
	`university_id` char(36) NOT NULL,
	`name_fr` varchar(160) NOT NULL,
	`name_ar` varchar(160) NOT NULL,
	`name_en` varchar(160) NOT NULL,
	`status` enum('draft','published','archived') NOT NULL DEFAULT 'draft',
	`source` varchar(255),
	`verified_at` datetime,
	`verified_by` char(36),
	`recheck_at` datetime,
	`created_at` datetime NOT NULL,
	`updated_at` datetime NOT NULL,
	CONSTRAINT `faculties_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `login_attempts` (
	`attempt_key` char(64) NOT NULL,
	`count` int NOT NULL DEFAULT 0,
	`first_at` datetime NOT NULL,
	`locked_until` datetime,
	CONSTRAINT `login_attempts_attempt_key` PRIMARY KEY(`attempt_key`)
);
--> statement-breakpoint
CREATE TABLE `origin_answers` (
	`user_id` char(36) NOT NULL,
	`origin` enum('algerian','foreign','undisclosed') NOT NULL,
	`country` char(2),
	`arrival_date` date,
	`created_at` datetime NOT NULL,
	`updated_at` datetime NOT NULL,
	CONSTRAINT `origin_answers_user_id` PRIMARY KEY(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `profiles` (
	`user_id` char(36) NOT NULL,
	`residence_address_ar` varchar(300),
	`journey_stage` enum('prepare','arrive','settle','study','next') NOT NULL DEFAULT 'prepare',
	`dyslexia_font` boolean NOT NULL DEFAULT false,
	`created_at` datetime NOT NULL,
	`updated_at` datetime NOT NULL,
	CONSTRAINT `profiles_user_id` PRIMARY KEY(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` char(36) NOT NULL,
	`user_id` char(36) NOT NULL,
	`token_hash` char(64) NOT NULL,
	`expires_at` datetime NOT NULL,
	`second_factor_at` datetime,
	`device_label` varchar(120),
	`created_at` datetime NOT NULL,
	`updated_at` datetime NOT NULL,
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `sessions_token_hash_unique` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `universities` (
	`id` char(36) NOT NULL,
	`name_fr` varchar(160) NOT NULL,
	`name_ar` varchar(160) NOT NULL,
	`name_en` varchar(160) NOT NULL,
	`status` enum('draft','published','archived') NOT NULL DEFAULT 'draft',
	`source` varchar(255),
	`verified_at` datetime,
	`verified_by` char(36),
	`recheck_at` datetime,
	`created_at` datetime NOT NULL,
	`updated_at` datetime NOT NULL,
	CONSTRAINT `universities_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `user_roles` (
	`user_id` char(36) NOT NULL,
	`role` enum('companion','verifier','editor','moderator','support','super') NOT NULL,
	`granted_by` char(36),
	`created_at` datetime NOT NULL,
	`updated_at` datetime NOT NULL,
	CONSTRAINT `user_roles_user_id_role_pk` PRIMARY KEY(`user_id`,`role`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` char(36) NOT NULL,
	`matricule` varchar(32),
	`first_name` varchar(80) NOT NULL,
	`last_name` varchar(80) NOT NULL,
	`birth_date` date,
	`university_id` char(36),
	`faculty_id` char(36),
	`level` varchar(16),
	`lang` enum('fr','ar','en') NOT NULL DEFAULT 'fr',
	`account_status` enum('unverified','pending','verified','refused') NOT NULL DEFAULT 'unverified',
	`activation_code_hash` varchar(200),
	`suspended_at` datetime,
	`created_at` datetime NOT NULL,
	`updated_at` datetime NOT NULL,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_matricule_unique` UNIQUE(`matricule`)
);
--> statement-breakpoint
CREATE TABLE `verifications` (
	`id` char(36) NOT NULL,
	`user_id` char(36) NOT NULL,
	`method` enum('card','letter','passport') NOT NULL,
	`status` enum('pending','approved','refused') NOT NULL DEFAULT 'pending',
	`reason` varchar(500),
	`decided_by` char(36),
	`decided_at` datetime,
	`created_at` datetime NOT NULL,
	`updated_at` datetime NOT NULL,
	CONSTRAINT `verifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `audit_log` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`actor_id` char(36),
	`action` varchar(80) NOT NULL,
	`target_type` varchar(40),
	`target_id` varchar(64),
	`meta` json,
	`created_at` datetime NOT NULL,
	CONSTRAINT `audit_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `feature_flags` (
	`flag_key` varchar(80) NOT NULL,
	`enabled` boolean NOT NULL DEFAULT false,
	`created_at` datetime NOT NULL,
	`updated_at` datetime NOT NULL,
	CONSTRAINT `feature_flags_flag_key` PRIMARY KEY(`flag_key`)
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`setting_key` varchar(80) NOT NULL,
	`value` json NOT NULL,
	`created_at` datetime NOT NULL,
	`updated_at` datetime NOT NULL,
	CONSTRAINT `settings_setting_key` PRIMARY KEY(`setting_key`)
);
--> statement-breakpoint
ALTER TABLE `access_needs` ADD CONSTRAINT `access_needs_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `consents` ADD CONSTRAINT `consents_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `documents` ADD CONSTRAINT `documents_verification_id_verifications_id_fk` FOREIGN KEY (`verification_id`) REFERENCES `verifications`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `faculties` ADD CONSTRAINT `faculties_university_id_universities_id_fk` FOREIGN KEY (`university_id`) REFERENCES `universities`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `origin_answers` ADD CONSTRAINT `origin_answers_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `profiles` ADD CONSTRAINT `profiles_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_roles` ADD CONSTRAINT `user_roles_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_university_id_universities_id_fk` FOREIGN KEY (`university_id`) REFERENCES `universities`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_faculty_id_faculties_id_fk` FOREIGN KEY (`faculty_id`) REFERENCES `faculties`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `verifications` ADD CONSTRAINT `verifications_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `consents_user` ON `consents` (`user_id`,`category`);--> statement-breakpoint
CREATE INDEX `sessions_user` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `verifications_queue` ON `verifications` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `audit_target` ON `audit_log` (`target_type`,`target_id`);--> statement-breakpoint
CREATE INDEX `audit_actor` ON `audit_log` (`actor_id`,`created_at`);