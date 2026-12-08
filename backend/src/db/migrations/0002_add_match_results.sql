CREATE TABLE "match" (
	"id" text PRIMARY KEY NOT NULL,
	"game_id" text NOT NULL,
	"started_at" timestamp NOT NULL,
	"ended_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "match_player" (
	"match_id" text NOT NULL,
	"user_id" text NOT NULL,
	"outcome" text NOT NULL,
	CONSTRAINT "match_player_match_id_user_id_pk" PRIMARY KEY("match_id","user_id")
);

ALTER TABLE "match" ADD CONSTRAINT "match_game_id_game_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."game"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_player" ADD CONSTRAINT "match_player_match_id_match_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."match"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_player" ADD CONSTRAINT "match_player_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "match_player_userId_idx" ON "match_player" USING btree ("user_id");