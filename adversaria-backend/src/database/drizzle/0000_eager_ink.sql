-- Current sql file was generated after introspecting the database
-- If you want to run this migration please uncomment this code before executing migrations
/*
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"login" varchar(30) NOT NULL,
	"email" varchar(30) NOT NULL,
	"password_hash" varchar(255) NOT NULL,
	"created_at" timestamp NOT NULL,
	CONSTRAINT "users_login_key" UNIQUE("login"),
	CONSTRAINT "users_email_key" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "scenarios" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"title" varchar(100) NOT NULL,
	"graph_data" jsonb NOT NULL,
	"updated_at" timestamp NOT NULL,
	CONSTRAINT "scenarios_user_id_key" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "system_templates" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" varchar(100) NOT NULL,
	"description" text NOT NULL,
	"default_graph_data" jsonb NOT NULL,
	"is_active" boolean NOT NULL
);
--> statement-breakpoint
ALTER TABLE "scenarios" ADD CONSTRAINT "scenarios_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
*/