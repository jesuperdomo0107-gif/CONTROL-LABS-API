/**
 * Asigna (o cambia) la contraseña de un usuario existente.
 * Uso:   npm run user:set-password -- correo@sena.edu.co
 * La contraseña se pide por consola sin mostrarse y solo se guarda su hash bcrypt.
 */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import readline from 'node:readline';
import { prisma } from '../src/db/prisma';

const askHidden = (question: string): Promise<string> =>
  new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const rlAny = rl as unknown as { _writeToOutput: (text: string) => void };
    let muted = false;
    rlAny._writeToOutput = (text: string): void => {
      if (!muted) process.stdout.write(text);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
    muted = true;
  });

const main = async (): Promise<void> => {
  const email = (process.argv[2] ?? '').trim().toLowerCase();
  if (!email) {
    throw new Error('Indica el correo: npm run user:set-password -- correo@sena.edu.co');
  }

  const password = process.env.INITIAL_PASSWORD ?? (await askHidden('Contraseña nueva (máx. 72 bytes): '));
  const size = Buffer.byteLength(password, 'utf8');
  if (size < 8 || size > 72) {
    throw new Error('La contraseña debe tener entre 8 y 72 bytes.');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const result = await prisma.user.updateMany({
    where: { email, activo: true },
    data: { passwordHash }
  });

  if (result.count !== 1) {
    throw new Error(`No se actualizó ninguna cuenta activa con el correo ${email}.`);
  }
  console.log(`Contraseña asignada a ${email}.`);
};

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
