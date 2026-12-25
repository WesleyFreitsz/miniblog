const production = process.env.NODE_ENV === 'production';

function required(name: string, developmentValue: string): string {
  const value = process.env[name] || (production ? undefined : developmentValue);
  if (!value) throw new Error(`Defina a variável de ambiente ${name}`);
  return value;
}

export const config = {
  production,
  port: Number(process.env.PORT ?? 3102),
  webOrigin: required('WEB_ORIGIN', 'http://localhost:4202'),
  databaseUrl: required('DATABASE_URL', 'pglite:.data'),
  trustedProxies: Number(process.env.TRUSTED_PROXIES ?? 0),
};
