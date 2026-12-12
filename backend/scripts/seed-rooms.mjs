import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required to create the initial data.');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const rooms = [
  { id: 'de000000-0000-4000-8000-000000000001', name: 'Study Room A', type: 'study', capacity: 6, location: 'First floor' },
  { id: 'de000000-0000-4000-8000-000000000002', name: 'Meeting Room A', type: 'meeting', capacity: 10, location: 'Second floor' },
  { id: 'de000000-0000-4000-8000-000000000003', name: 'Study Room B', type: 'study', capacity: 4, location: 'Second floor' },
  { id: 'de000000-0000-4000-8000-000000000004', name: 'Meeting Room B', type: 'meeting', capacity: 8, location: 'First floor' },
  { id: 'de000000-0000-4000-8000-000000000005', name: 'Study Room C', type: 'study', capacity: 2, location: 'Library' },
  { id: 'de000000-0000-4000-8000-000000000006', name: 'Meeting Room C', type: 'meeting', capacity: 20, location: 'Ground floor' },
];

const students = [
  { name: 'Youssef Fouzi', email: 'youssef@demo.bookit.local', status: 'APPROVED' },
  { name: 'Assia Chalh', email: 'assia@demo.bookit.local', status: 'APPROVED' },
  { name: 'Hamza Lamhansal', email: 'hamza@demo.bookit.local', status: 'PENDING' },
].map((student, index) => ({
  ...student,
  id: `de000000-0000-4000-9000-00000000000${index + 1}`,
  passwordHash: '!',
}));

const HOUR = 3_600_000;
const campusClock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Africa/Casablanca', dateStyle: 'short', timeStyle: 'medium',
});

function campusTime(dayOffset, hour) {
  const day = campusClock.format(new Date(Date.now() + dayOffset * 24 * HOUR)).slice(0, 10);
  const asUtc = Date.parse(`${day}T${String(hour).padStart(2, '0')}:00:00Z`);
  const offset = Date.parse(`${campusClock.format(new Date(asUtc)).replace(' ', 'T')}Z`) - asUtc;
  return new Date(asUtc - offset);
}

const plan = [
  [-2, 0, 'study', 9],
  [-1, 1, 'study', 10],
  [-1, 0, 'meeting', 14],
  [-1, 1, 'meeting', 16, true],
  [0, 0, 'study', 14],
  [0, 1, 'meeting', 11],
  [1, 1, 'study', 9],
];

function demoBookings(allRooms) {
  return plan.flatMap(([day, student, type, hour, cancelled], number) => {
    const choices = allRooms.filter((room) => room.type === type);
    if (!choices.length) return [];
    const userId = students[student].id;
    const startsAt = campusTime(day, hour);
    const createdAt = new Date(Math.min(startsAt.getTime() - 48 * HOUR, Date.now() - 2 * HOUR));
    return {
      userId,
      roomId: choices[number % choices.length].id,
      roomType: type,
      startsAt,
      endsAt: new Date(startsAt.getTime() + (type === 'study' ? 4 : 1) * HOUR),
      createdAt,
      ...(cancelled && {
        status: 'cancelled',
        cancelledAt: new Date(createdAt.getTime() + HOUR),
        cancelledBy: userId,
        cancellationReason: 'student.cancelled',
      }),
    };
  });
}

try {
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('initial-room-seed'))`;
    if (!(await tx.room.count())) {
      await tx.room.createMany({ data: rooms });
      console.log('Created the initial campus rooms.');
    }
    if (await tx.user.count({ where: { role: 'STUDENT' } })) return;
    if (await tx.booking.count()) return;
    const activeRooms = await tx.room.findMany({
      where: { active: true, deletedAt: null },
      orderBy: { id: 'asc' },
    });
    await tx.user.createMany({ data: students });
    await tx.booking.createMany({ data: demoBookings(activeRooms) });
    console.log('Created demo students and bookings.');
  });
} finally {
  await prisma.$disconnect();
}
