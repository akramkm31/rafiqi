-- Undoes migrations/0007_rafiqi.sql and everything Rafiqi stored. Run by hand, never by the app: docs/rafiqi-data.md.
DROP TABLE IF EXISTS `rafiqi_messages`;
--> statement-breakpoint
DROP TABLE IF EXISTS `rafiqi_actions`;
--> statement-breakpoint
DROP TABLE IF EXISTS `rafiqi_conversations`;
--> statement-breakpoint
DROP TABLE IF EXISTS `rafiqi_usage`;
--> statement-breakpoint
DROP TABLE IF EXISTS `rafiqi_student_state`;
--> statement-breakpoint
DELETE FROM `__drizzle_migrations` WHERE `created_at` = 1798235445179;
