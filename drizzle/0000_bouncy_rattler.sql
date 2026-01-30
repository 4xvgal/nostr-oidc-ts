CREATE TABLE `api_keys` (
	`id` text PRIMARY KEY NOT NULL,
	`label` text NOT NULL,
	`key_prefix` text NOT NULL,
	`key_hash` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer,
	`last_used_at` integer,
	`is_active` integer DEFAULT true
);
--> statement-breakpoint
CREATE UNIQUE INDEX `api_keys_key_hash_unique` ON `api_keys` (`key_hash`);--> statement-breakpoint
CREATE TABLE `auth_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`client_id` text NOT NULL,
	`redirect_uri` text NOT NULL,
	`scope` text NOT NULL,
	`state` text,
	`nonce` text,
	`code_challenge` text,
	`code_challenge_method` text,
	`user_id` text,
	`done` integer DEFAULT false,
	`expires_at` integer
);
--> statement-breakpoint
CREATE TABLE `clients` (
	`id` text PRIMARY KEY NOT NULL,
	`secret_hash` text NOT NULL,
	`redirect_uris` text,
	`grant_types` text,
	`response_types` text,
	`application_type` text DEFAULT 'web',
	`token_endpoint_auth_method` text
);
--> statement-breakpoint
CREATE TABLE `configuration` (
	`id` integer PRIMARY KEY DEFAULT 1 NOT NULL,
	`max_clients` integer DEFAULT 5,
	`max_users` integer DEFAULT 1000,
	`registration_type` text DEFAULT 'manual',
	`nsec_encrypted` blob,
	`encryption_key` blob,
	`updated_at` integer
);
--> statement-breakpoint
CREATE TABLE `device_codes` (
	`device_code` text PRIMARY KEY NOT NULL,
	`user_code` text NOT NULL,
	`client_id` text NOT NULL,
	`scope` text,
	`user_id` text,
	`expires_at` integer,
	`status` text DEFAULT 'pending'
);
--> statement-breakpoint
CREATE UNIQUE INDEX `device_codes_user_code_unique` ON `device_codes` (`user_code`);--> statement-breakpoint
CREATE TABLE `tokens` (
	`id` text PRIMARY KEY NOT NULL,
	`grant_id` text,
	`kind` text NOT NULL,
	`payload` text,
	`expires_at` integer,
	`consumed_at` integer
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`npub` blob NOT NULL,
	`preferred_language` text DEFAULT 'en',
	`is_admin` integer DEFAULT false,
	`active` integer DEFAULT true,
	`created_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_npub_unique` ON `users` (`npub`);