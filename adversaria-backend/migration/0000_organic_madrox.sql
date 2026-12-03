CREATE TABLE "asset_quotes" (
	"id" serial PRIMARY KEY NOT NULL,
	"asset_type" varchar(20) NOT NULL,
	"code" varchar(10) NOT NULL,
	"quote_date" date NOT NULL,
	"value" numeric(12, 4) NOT NULL,
	CONSTRAINT "uq_asset_quotes_type_code_date" UNIQUE("quote_date","code","asset_type")
);
--> statement-breakpoint
CREATE TABLE "macro_indicators" (
	"id" serial PRIMARY KEY NOT NULL,
	"indicator_type" varchar(50) NOT NULL,
	"effective_date" date NOT NULL,
	"value" numeric(8, 4) NOT NULL,
	CONSTRAINT "uq_macro_indicators_type_date" UNIQUE("effective_date","indicator_type")
);
--> statement-breakpoint
CREATE TABLE "market_rates" (
	"id" serial PRIMARY KEY NOT NULL,
	"rate_type" varchar(30) NOT NULL,
	"term_category" varchar(30) NOT NULL,
	"currency" varchar(10) NOT NULL,
	"period_date" date NOT NULL,
	"value" numeric(8, 4) NOT NULL,
	CONSTRAINT "uq_market_rates_type_category_currency_date" UNIQUE("period_date","term_category","currency","rate_type")
);
--> statement-breakpoint
CREATE TABLE "roles" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(30) NOT NULL,
	CONSTRAINT "roles_name_key" UNIQUE("name")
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
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"login" varchar(30) NOT NULL,
	"email" varchar(30) NOT NULL,
	"password_hash" varchar(255) NOT NULL,
	"created_at" timestamp NOT NULL,
	"role_id" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "users_login_key" UNIQUE("login"),
	CONSTRAINT "users_email_key" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "zcyc_curves" (
	"id" serial PRIMARY KEY NOT NULL,
	"curve_date" date NOT NULL,
	"points" jsonb NOT NULL,
	CONSTRAINT "zcyc_curves_curve_date_key" UNIQUE("curve_date")
);
--> statement-breakpoint
ALTER TABLE "scenarios" ADD CONSTRAINT "scenarios_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE no action ON UPDATE no action;