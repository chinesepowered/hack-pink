/** Removes ratings posted by the automated demo recorder (its tip always ends "lock your car after 10pm."). */
import { connect } from '@tidbcloud/serverless';

const c = connect({ url: process.env.TIDB_URL! });
await c.execute("DELETE FROM ratings WHERE note LIKE '%lock your car after 10pm%' OR note LIKE '%Hyde & Eddy is rough after 10pm%'");
const rows = (await c.execute('SELECT COUNT(*) AS n FROM ratings')) as any[];
console.log('ratings remaining:', rows[0].n);
