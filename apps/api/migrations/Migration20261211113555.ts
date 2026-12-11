import { Migration } from '@mikro-orm/migrations';

export class Migration20261211113555 extends Migration {

  override name = 'Migration20261211113555';

  override up(): void | Promise<void> {
    this.addSql(`alter table "chat" add "contextResetAt" timestamptz null;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "chat" drop column "contextResetAt";`);
  }

}
