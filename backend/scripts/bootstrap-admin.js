import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
const connectionString = process.env.DATABASE_URL;

if (!email || !password || !connectionString) {
  console.error(
    'Set BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_PASSWORD, and DATABASE_URL.',
  );
  process.exit(1);
}
if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254) {
  console.error('BOOTSTRAP_ADMIN_EMAIL must be a valid email address.');
  process.exit(1);
}
if (Buffer.byteLength(password, 'utf8') < 8 || Buffer.byteLength(password, 'utf8') > 72) {
  console.error('BOOTSTRAP_ADMIN_PASSWORD must be 8 to 72 UTF-8 bytes.');
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

try {
  await prisma.$transaction(async (transaction) => {
    await transaction.$executeRaw`
      SELECT pg_advisory_xact_lock(hashtext('admin-access-change'));
    `;
    const approvedAdmins = await transaction.user.count({
      where: { role: 'ADMIN', status: 'APPROVED' },
    });
    if (approvedAdmins > 0) {
      throw new Error('An approved administrator already exists.');
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await transaction.user.create({
      data: {
        name: email.split('@')[0],
        email,
        passwordHash,
        role: 'ADMIN',
        status: 'APPROVED',
      },
    });
  });
  console.log(`Created the first approved administrator: ${email}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Admin bootstrap failed.');
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
