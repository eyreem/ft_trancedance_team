import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createHash } from 'node:crypto';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma.service.js';
import { Clock } from '../src/bookings/clock.service.js';
import { sessionFixture } from './fixtures.js';

const now = new Date('2026-04-20T08:30:00Z');
const details = { name: 'Scheduled room', type: 'meeting', capacity: 4, location: 'Campus', availableHours: [9, 10, 11, 14, 15] };

describe('Room opening hours', () => {
  let app: INestApplication;
  let db: PrismaService;
  let admin: Awaited<ReturnType<typeof sessionFixture>>;
  let student: typeof admin;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(Clock).useValue({ now: () => now }).compile();
    app = module.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
    db = app.get(PrismaService);
  });
  beforeEach(async () => {
    admin = await sessionFixture(db, 'ADMIN');
    student = await sessionFixture(db);
  });
  afterAll(() => app.close());

  it('saves separate hours, validates them and returns only enabled slots', async () => {
    const created = await http().post('/rooms').set('Cookie', admin.cookie).send(details).expect(201);
    expect(created.body).toMatchObject({ availableHours: [9, 10, 11, 14, 15] });
    const id = created.body.id;
    const availability = await http().get(`/rooms/${id}/availability`)
      .set('Cookie', student.cookie).query({ date: '2026-04-21' }).expect(200);
    expect(availability.body.slots.map((slot: { localStart: string }) => slot.localStart.slice(11, 16)))
      .toEqual(['09:00', '10:00', '11:00', '14:00', '15:00']);
    await http().patch(`/rooms/${id}`).set('Cookie', admin.cookie)
      .send({ availableHours: [9, 10, 14] }).expect(200);
    const invalid = await http().patch(`/rooms/${id}`).set('Cookie', admin.cookie)
      .send({ availableHours: [24] }).expect(400);
    expect(invalid.body.code).toBe('VALIDATION_ERROR');
    await http().patch(`/rooms/${id}`).set('Cookie', admin.cookie)
      .send({ availableHours: [9, 9] }).expect(400);
    await http().patch(`/rooms/${id}`).set('Cookie', admin.cookie)
      .send({ availableHours: [] }).expect(200);
    const closed = await http().get(`/rooms/${id}/availability`)
      .set('Cookie', student.cookie).query({ date: '2026-04-21' }).expect(200);
    expect(closed.body.slots).toEqual([]);
  });

  it('rejects bookings outside hours from both sessions and API keys', async () => {
    const created = await http().post('/rooms').set('Cookie', admin.cookie).send(details).expect(201);
    const roomId = created.body.id;
    const outside = await http().post('/bookings').set('Cookie', student.cookie)
      .send({ roomId, startsAt: '2026-04-21T07:00:00Z' }).expect(409);
    expect(outside.body.code).toBe('ROOM_CLOSED');
    const key = 'tk_live_room-hours-test-key';
    await db.apiKey.create({ data: { userId: student.id, name: 'Hours test',
      keyHash: createHash('sha256').update(key).digest('hex'), scopes: ['bookings:write'] } });
    const publicResult = await http().post('/api/public/bookings').set('Authorization', `Bearer ${key}`)
      .send({ roomId, startTime: '2026-04-21T07:00:00Z', endTime: '2026-04-21T08:00:00Z' }).expect(409);
    expect(publicResult.body.code).toBe('ROOM_CLOSED');
    await http().post('/bookings').set('Cookie', student.cookie)
      .send({ roomId, startsAt: '2026-04-21T08:00:00Z' }).expect(201);
  });

  it('preserves pending and confirmed bookings when an edit would exclude them', async () => {
    const created = await http().post('/rooms').set('Cookie', admin.cookie).send(details).expect(201);
    const roomId = created.body.id;
    const booking = await http().post('/bookings').set('Cookie', student.cookie)
      .send({ roomId, startsAt: '2026-04-21T08:00:00Z' }).expect(201);
    for (const status of ['pending', 'confirmed']) {
      await db.booking.update({ where: { id: booking.body.id }, data: { status: status as 'pending' | 'confirmed' } });
      const result = await http().patch(`/rooms/${roomId}`).set('Cookie', admin.cookie)
        .send({ availableHours: [10, 11, 14, 15] }).expect(409);
      expect(result.body.code).toBe('ROOM_HOURS_CONFLICT');
    }
    expect(await db.room.findUnique({ where: { id: roomId } })).toMatchObject({ availableHours: [9, 10, 11, 14, 15] });
  });

  it('keeps study sessions fixed and preserves hours through CSV export and import', async () => {
    const created = await http().post('/rooms').set('Cookie', admin.cookie)
      .send({ ...details, type: 'study', availableHours: [8, 9, 10, 16, 17, 18, 19] }).expect(201);
    const availability = await http().get(`/rooms/${created.body.id}/availability`)
      .set('Cookie', student.cookie).query({ date: '2026-04-21' }).expect(200);
    expect(availability.body.slots.map((slot: { localStart: string }) => slot.localStart.slice(11, 16)))
      .toEqual(['16:00']);
    const incomplete = await http().post('/bookings').set('Cookie', student.cookie)
      .send({ roomId: created.body.id, startsAt: '2026-04-21T07:00:00Z' }).expect(409);
    expect(incomplete.body.code).toBe('ROOM_CLOSED');
    const exported = await http().get('/rooms/export?format=csv').set('Cookie', admin.cookie).expect(200);
    expect(exported.text).toContain('availableHours');
    await http().post('/rooms/import').set('Cookie', admin.cookie)
      .attach('file', Buffer.from(exported.text), 'rooms.csv').expect(201);
    expect(await db.room.findUnique({ where: { id: created.body.id } })).toMatchObject({ availableHours: [8, 9, 10, 16, 17, 18, 19] });
  });
});
