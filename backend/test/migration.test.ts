import { PGlite } from "@electric-sql/pglite";
import { expect, it } from "vitest";
import { migrationNames, runMigration } from "./database";

const NAME = "20261227000000_add_invoice_payments";

it("liga os pagamentos antigos às faturas sem inventar vínculo", async () => {
  const database = new PGlite();
  for (const name of migrationNames().filter((item) => item < NAME)) await runMigration(database, name);

  await database.exec(`
    INSERT INTO users VALUES ('u','Ana','a@a.com','x',now(),now());
    INSERT INTO workspaces (id,owner_id,name,type,updated_at) VALUES ('w','u','Casa','PERSONAL',now());
    INSERT INTO cards (id,workspace_id,name,brand,"limit",closing_day,due_day,updated_at) VALUES
      ('c1','w','Roxo','VISA',1,20,5,now()), ('c2','w','Igual','VISA',1,20,5,now()), ('c3','w','Igual','VISA',1,20,5,now());
    INSERT INTO card_invoices (id,workspace_id,card_id,reference_month,reference_year,opening_date,closing_date,due_date,total_amount,status,updated_at) VALUES
      ('dobro','w','c1',10,2026,now(),now(),now(),100,'PAID',now()),
      ('sobra','w','c1',11,2026,now(),now(),now(),180,'PAID',now()),
      ('aberta','w','c1',12,2026,now(),now(),now(),70,'OPEN',now()),
      ('i2','w','c2',11,2026,now(),now(),now(),30,'PAID',now()),
      ('i3','w','c3',11,2026,now(),now(),now(),40,'PAID',now());
    INSERT INTO transactions (id,workspace_id,type,kind,amount,description,notes,transaction_date,updated_at) VALUES
      ('p1','w','EXPENSE','CARD_INVOICE_PAYMENT',100,'Pagamento de fatura Roxo','Pagamento da fatura 10/2026',now(),now()),
      ('p2','w','EXPENSE','CARD_INVOICE_PAYMENT',100,'Pagamento de fatura Roxo','Pagamento da fatura 10/2026',now(),now()),
      ('p3','w','EXPENSE','CARD_INVOICE_PAYMENT',100,'Pagamento de fatura Roxo','Pagamento da fatura 11/2026',now(),now()),
      ('p4','w','EXPENSE','CARD_INVOICE_PAYMENT',30,'Pagamento de fatura Igual','Pagamento da fatura 11/2026',now(),now()),
      ('t','w','EXPENSE','STANDARD',40,'Compra',null,now(),now());
    INSERT INTO installments (id,workspace_id,transaction_id,invoice_id,installment_number,total_installments,amount,updated_at) VALUES
      ('n1','w','t','i3',1,2,40,now());
  `);
  await runMigration(database, NAME);

  const payments = await database.query<{ id: string; card_invoice_id: string | null }>(
    `SELECT id, card_invoice_id FROM transactions WHERE id LIKE 'p%' ORDER BY id`
  );
  expect(payments.rows.map((row) => row.card_invoice_id)).toEqual(["dobro", "dobro", "sobra", null]);

  const invoices = await database.query<{ id: string; paid: number }>(`SELECT id, paid_amount::float AS paid FROM card_invoices`);
  expect(Object.fromEntries(invoices.rows.map((row) => [row.id, row.paid]))).toEqual({ dobro: 200, sobra: 100, aberta: 0, i2: 0, i3: 40 });
});

it("recupera o dia 31 só de quem foi encurtado pelo mês", async () => {
  const name = "20261227010000_add_subscription_billing_day";
  const database = new PGlite();
  for (const item of migrationNames().filter((migration) => migration < name)) await runMigration(database, item);

  await database.exec(`
    INSERT INTO users VALUES ('u','Ana','a@a.com','x',now(),now());
    INSERT INTO workspaces (id,owner_id,name,type,updated_at) VALUES ('w','u','Casa','PERSONAL',now());
    INSERT INTO subscriptions (id,workspace_id,name,amount,billing_cycle,next_billing_date,updated_at) VALUES
      ('encurtada','w','A',1,'MONTHLY','2026-12-30 12:00',now()),
      ('comum','w','B',1,'MONTHLY','2026-12-10 12:00',now()),
      ('mudou','w','C',1,'MONTHLY','2027-01-10 12:00',now()),
      ('nova','w','D',1,'MONTHLY','2027-02-28 12:00',now());
    INSERT INTO transactions (id,workspace_id,type,amount,description,transaction_date,updated_at) VALUES ('t','w','EXPENSE',1,'x',now(),now());
    INSERT INTO subscription_charges (id,workspace_id,subscription_id,transaction_id,reference_date,amount) VALUES
      ('1','w','encurtada','t','2026-10-31 12:00',1), ('2','w','encurtada','t','2026-11-30 12:00',1),
      ('3','w','mudou','t','2026-11-20 12:00',1), ('4','w','comum','t','2026-11-10 12:00',1);
  `);
  await runMigration(database, name);

  const { rows } = await database.query<{ id: string; billing_day: number }>(`SELECT id, billing_day FROM subscriptions`);
  expect(Object.fromEntries(rows.map((row) => [row.id, row.billing_day]))).toEqual({ encurtada: 31, comum: 10, mudou: 10, nova: 28 });
});

it("reparte o valor investido dos resgates antigos", async () => {
  const name = "20261227030000_fix_investment_withdrawals";
  const database = new PGlite();
  for (const item of migrationNames().filter((migration) => migration < name)) await runMigration(database, item);

  const investment = (id: string, invested: number, current: number) =>
    `('${id}','w','${id}','STOCK',${invested},${current},now(),now())`;
  const entry = (id: string, type: string, amount: number, index = 0) => `('${id}-${type}-${index}','w','${id}','${type}',${amount},now())`;
  await database.exec(`
    INSERT INTO users VALUES ('u','Ana','a@a.com','x',now(),now());
    INSERT INTO workspaces (id,owner_id,name,type,updated_at) VALUES ('w','u','Casa','PERSONAL',now());
    INSERT INTO investments (id,workspace_id,name,type,invested_amount,current_amount,investment_date,updated_at) VALUES
      ${[investment("parcial", 1000, 900), investment("total", 1000, 0), investment("corrigido", 600, 600), investment("sem", 500, 400)].join()};
    INSERT INTO investment_contributions (id,workspace_id,investment_id,type,amount,reference_date) VALUES
      ${[entry("parcial", "CONTRIBUTION", 1000), entry("parcial", "WITHDRAWAL", 300), entry("total", "CONTRIBUTION", 1000), entry("total", "WITHDRAWAL", 700), entry("total", "WITHDRAWAL", 500, 1), entry("corrigido", "CONTRIBUTION", 1000), entry("corrigido", "WITHDRAWAL", 400), entry("sem", "CONTRIBUTION", 500)].join()};
  `);
  await runMigration(database, name);

  const investments = await database.query<{ id: string; invested: number; status: string }>(`SELECT id, invested_amount::float AS invested, status FROM investments`);
  expect(Object.fromEntries(investments.rows.map((row) => [row.id, [row.invested, row.status]]))).toEqual({
    parcial: [750, "ACTIVE"], total: [0, "REDEEMED"], corrigido: [600, "ACTIVE"], sem: [500, "ACTIVE"],
  });
  const principal = await database.query<{ total: number }>(`SELECT principal_amount::float AS total FROM investment_contributions WHERE type = 'WITHDRAWAL' ORDER BY id`);
  expect(principal.rows.map((row) => row.total)).toEqual([null, 250, 583.33, 416.67]);
});

it("padroniza os e-mails sem juntar contas repetidas", async () => {
  const name = "20261227040000_add_sessions";
  const database = new PGlite();
  for (const item of migrationNames().filter((migration) => migration < name)) await runMigration(database, item);
  await database.exec(`
    INSERT INTO users (id,name,email,password_hash,updated_at) VALUES
      ('1','A','Ana@X.com','x',now()), ('2','B','bia@x.com','x',now()), ('3','C','BIA@x.com','x',now()), ('4','D','Caio@x.com','x',now()), ('5','E','CAIO@x.com','x',now());
  `);
  await runMigration(database, name);

  const { rows } = await database.query<{ email: string }>(`SELECT email FROM users ORDER BY id`);
  expect(rows.map((row) => row.email)).toEqual(["ana@x.com", "bia@x.com", "BIA@x.com", "Caio@x.com", "CAIO@x.com"]);
});

it("tira do saldo só o que ainda está no futuro", async () => {
  const name = "20261227050000_add_scheduled_transactions";
  const database = new PGlite();
  for (const item of migrationNames().filter((migration) => migration < name)) await runMigration(database, item);
  const transaction = (id: string, type: string, amount: number, date: string, extra: { source?: string; target?: string; card?: string; status?: string } = {}) =>
    `('${id}','w','${type}','${extra.status ?? "PAID"}',${amount},'x',${date},now(),${[extra.source, extra.target, extra.card].map((value) => (value ? `'${value}'` : "NULL")).join()})`;
  await database.exec(`
    INSERT INTO users (id,name,email,password_hash,updated_at) VALUES ('u','Ana','a@a.com','x',now());
    INSERT INTO workspaces (id,owner_id,name,type,updated_at) VALUES ('w','u','Casa','PERSONAL',now());
    INSERT INTO accounts (id,workspace_id,name,type,current_balance,updated_at) VALUES ('a','w','A','CHECKING',1000,now()), ('b','w','B','CHECKING',500,now());
    INSERT INTO cards (id,workspace_id,name,brand,"limit",closing_day,due_day,updated_at) VALUES ('c','w','C','VISA',1,1,10,now());
    INSERT INTO goals (id,workspace_id,name,target_amount,current_amount,updated_at) VALUES ('cheia','w','A',10,10,now()), ('meio','w','B',10,5,now());
    INSERT INTO transactions (id,workspace_id,type,status,amount,description,transaction_date,updated_at,source_account_id,destination_account_id,card_id) VALUES
      ${[
        transaction("receita", "INCOME", 300, "now() + interval '40 days'", { target: "a" }),
        transaction("despesa", "EXPENSE", 50, "now() + interval '40 days'", { source: "a" }),
        transaction("troca", "TRANSFER", 100, "now() + interval '40 days'", { source: "a", target: "b" }),
        transaction("antiga", "EXPENSE", 70, "now() - interval '40 days'", { source: "a", status: "PENDING" }),
        transaction("cartao", "EXPENSE", 90, "now() - interval '40 days'", { card: "c", status: "PENDING" }),
      ].join()};
  `);
  await runMigration(database, name);

  const accounts = await database.query<{ balance: number }>(`SELECT current_balance::float AS balance FROM accounts ORDER BY id`);
  expect(accounts.rows.map((row) => row.balance)).toEqual([850, 400]);
  const statuses = await database.query<{ id: string; status: string }>(`SELECT id, status FROM transactions`);
  expect(Object.fromEntries(statuses.rows.map((row) => [row.id, row.status]))).toEqual({ receita: "PENDING", despesa: "PENDING", troca: "PENDING", antiga: "PAID", cartao: "PENDING" });
  const goals = await database.query<{ status: string }>(`SELECT status FROM goals ORDER BY id`);
  expect(goals.rows.map((row) => row.status)).toEqual(["COMPLETED", "ACTIVE"]);
});
