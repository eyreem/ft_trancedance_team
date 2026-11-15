import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

if (process.env.NODE_ENV === 'production' || !process.env.DATABASE_URL) {
  throw new Error('Use a local development DATABASE_URL to seed demo rooms.');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
const rooms = [
  { id: 'de000000-0000-4000-8000-000000000001', name: 'Demo Study Room', type: 'study', capacity: 6, location: 'First floor' },
  { id: 'de000000-0000-4000-8000-000000000002', name: 'Demo Meeting Room', type: 'meeting', capacity: 10, location: 'Second floor' },
  { id: 'de000000-0000-4000-8000-000000000003', name: 'Demo Closed Room', type: 'study', capacity: 4, location: 'Second floor', active: false },
];

try {
  await prisma.room.createMany({ data: rooms, skipDuplicates: true });
} finally {
  await prisma.$disconnect();
}
