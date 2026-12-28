import { randomUUID } from "node:crypto";
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createDbClient } from "@home-hub/database/client";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL;
const source = fileURLToPath(
  new URL("../../../../packages/database/drizzle/", import.meta.url),
);

describe.runIf(Boolean(url))("Contacts retirement migration", () => {
  it("removes a populated module without affecting other memberships, settings or media", async () => {
    if (!url || !new URL(url).pathname.startsWith("/home_hub_test_")) {
      throw Error("Disposable home_hub_test_ database required");
    }
    const name = `home_hub_test_retire_contacts_${randomUUID().replaceAll("-", "")}`;
    const staging = await mkdtemp(join(tmpdir(), "hh-retire-contacts-"));
    const admin = createDbClient(url);
    let client: ReturnType<typeof createDbClient> | undefined;
    try {
      await admin.db.execute(sql.raw(`CREATE DATABASE "${name}"`));
      const database = new URL(url);
      database.pathname = `/${name}`;
      client = createDbClient(database.href);
      const { db } = client;
      const journal = JSON.parse(
        await readFile(join(source, "meta/_journal.json"), "utf8"),
      ) as { entries: { tag: string }[] };
      const cutover = journal.entries.findIndex(({ tag }) =>
        tag.startsWith("0064_"),
      );
      if (cutover < 0) {
        throw Error("Missing Contacts removal migration");
      }
      await mkdir(join(staging, "meta"));
      await writeFile(
        join(staging, "meta/_journal.json"),
        JSON.stringify({
          ...journal,
          entries: journal.entries.slice(0, cutover),
        }),
      );
      for (const { tag } of journal.entries.slice(0, cutover)) {
        await copyFile(join(source, `${tag}.sql`), join(staging, `${tag}.sql`));
      }
      await migrate(db, { migrationsFolder: staging });

      const household = randomUUID();
      const person = randomUUID();
      const profile = randomUUID();
      const entry = randomUUID();
      const contactAsset = randomUUID();
      const sharedAsset = randomUUID();
      const calendarItem = randomUUID();
      await db.transaction(async (tx) => {
        await tx.execute(
          sql`INSERT INTO users(id,username,email,password_hash) VALUES (${person},${person},${`${person}@example.invalid`},'fixture')`,
        );
        await tx.execute(
          sql`INSERT INTO households(id,name) VALUES (${household},'Existing household')`,
        );
        await tx.execute(
          sql`INSERT INTO household_members(id,household_id,user_id,role,sort_key,module_order) VALUES (${randomUUID()},${household},${person},'owner',42,'["lists","contacts","calendar"]')`,
        );
        await tx.execute(
          sql`INSERT INTO household_module_settings(household_id,module_key,enabled) VALUES (${household},'contacts',true),(${household},'calendar',true)`,
        );
        await tx.execute(
          sql`INSERT INTO contacts(id,household_id,name,normalized_name,search_text,last_write_id,last_write_hash) VALUES (${profile},${household},'Fixture','fixture','fixture',${randomUUID()},'fixture')`,
        );
        await tx.execute(
          sql`INSERT INTO contact_entries(id,household_id,entry_on,note,published,created_by,last_edited_by,last_write_id,last_write_hash) VALUES (${entry},${household},'2026-01-01','Fixture',true,${person},${person},${randomUUID()},'fixture')`,
        );
        await tx.execute(
          sql`INSERT INTO contact_entry_people(household_id,entry_id,contact_id) VALUES (${household},${entry},${profile})`,
        );
        for (const asset of [contactAsset, sharedAsset]) {
          await tx.execute(
            sql`INSERT INTO media(id,household_id,kind,object_key,content_type,byte_size,width,height,confirmed_at) VALUES (${asset},${household},'image',${`fixture/${asset}`},'image/png',100,24,24,now())`,
          );
          await tx.execute(
            sql`INSERT INTO contact_media(id,household_id,parent_id,entry_id,media_id,sort_key,published) VALUES (${randomUUID()},${household},${entry},${entry},${asset},0,true)`,
          );
        }
        await tx.execute(
          sql`INSERT INTO calendar_items(id,household_id,day,title,note,sort_key) VALUES (${calendarItem},${household},'2026-01-01','Keep this item','',0)`,
        );
        await tx.execute(
          sql`INSERT INTO calendar_media(id,household_id,item_id,media_id,sort_key) VALUES (${randomUUID()},${household},${calendarItem},${sharedAsset},0)`,
        );
      });

      await migrate(db, { migrationsFolder: source });
      expect(
        (
          await db.execute(
            sql`SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename IN ('contacts','contact_entries','contact_entry_people','contact_media')`,
          )
        ).rows,
      ).toEqual([]);
      expect(
        (
          await db.execute(
            sql`SELECT tablename FROM pg_publication_tables WHERE pubname='home_hub_zero' AND tablename IN ('contacts','contact_entries','contact_entry_people','contact_media')`,
          )
        ).rows,
      ).toEqual([]);
      expect(
        (
          await db.execute(
            sql`SELECT module_key, enabled FROM household_module_settings WHERE household_id=${household}`,
          )
        ).rows,
      ).toEqual([{ module_key: "calendar", enabled: true }]);
      expect(
        (
          await db.execute(
            sql`SELECT module_order, sort_key FROM household_members WHERE user_id=${person}`,
          )
        ).rows,
      ).toEqual([{ module_order: ["lists", "calendar"], sort_key: 42 }]);
      expect(
        (
          await db.execute(
            sql`SELECT id FROM media WHERE household_id=${household}`,
          )
        ).rows,
      ).toEqual([{ id: sharedAsset }]);
      expect(
        (
          await db.execute(
            sql`SELECT media_id FROM calendar_media WHERE item_id=${calendarItem}`,
          )
        ).rows,
      ).toEqual([{ media_id: sharedAsset }]);
    } finally {
      await client?.close();
      await admin.db.execute(sql.raw(`DROP DATABASE IF EXISTS "${name}"`));
      await admin.close();
      await rm(staging, { recursive: true, force: true });
    }
  });
});
