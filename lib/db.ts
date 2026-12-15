import { neon } from '@neondatabase/serverless';

let sqlClient: ReturnType<typeof neon> | null = null;

function getSql() {
  if (!sqlClient) {
    const dbUrl = process.env.DATABASE_URL;
    if (!dbUrl) {
      const dummy = Object.assign(
        () => Promise.resolve([]),
        { query: () => Promise.resolve([]) }
      ) as unknown as ReturnType<typeof neon>;
      return dummy;
    }
    sqlClient = neon(dbUrl);
  }
  return sqlClient;
}

export async function query<T = Record<string, unknown>>(
  text: string,
  params?: unknown[]
): Promise<T[]> {
  const sql = getSql();
  const result = await sql.query(text, params);
  return result as T[];
}
