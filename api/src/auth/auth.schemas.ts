import { z } from 'zod';

const email = z
  .string('Informe um e-mail válido.')
  .trim()
  .toLowerCase()
  .max(254, 'E-mail longo demais.')
  .pipe(z.email('Informe um e-mail válido.'));

export const loginSchema = z.object({
  email,
  password: z.string('Informe a senha.').max(200, 'Senha longa demais.'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  name: z.string('Informe seu nome.').trim().min(2, 'Informe seu nome.').max(60, 'Nome longo demais.'),
  email,
  password: z
    .string('Informe uma senha.')
    .min(10, 'A senha precisa de pelo menos 10 caracteres.')
    .max(200, 'Senha longa demais.'),
});
export type RegisterInput = z.infer<typeof registerSchema>;
