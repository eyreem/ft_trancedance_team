import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required to create the initial rooms.');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
const rooms = [
  { id: 'de000000-0000-4000-8000-000000000001', name: 'Study Room A', type: 'study', capacity: 6, location: 'First floor' },
  { id: 'de000000-0000-4000-8000-000000000002', name: 'Meeting Room A', type: 'meeting', capacity: 10, location: 'Second floor' },
  { id: 'de000000-0000-4000-8000-000000000003', name: 'Study Room B', type: 'study', capacity: 4, location: 'Second floor' },
];

try {
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('initial-room-seed'))`;
    if (await tx.room.count()) return;
    await tx.room.createMany({ data: rooms.map((room) => ({ ...room, equipment: ['wifi', 'power', 'whiteboard'] })) });
    console.log('Created the three initial campus rooms.');
  });
} finally {
  await prisma.$disconnect();
}
