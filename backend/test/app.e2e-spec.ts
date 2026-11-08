import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { PrismaService } from './../src/prisma.service.js';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('registers a pending student and never returns the password', async () => {
    const email = `student-${Date.now()}@example.com`;

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: `  ${email.toUpperCase()} `,
        password: 'StrongPassword123!',
      })
      .expect(201)
      .expect((response) => {
        expect(response.body).toMatchObject({
          email,
          role: 'STUDENT',
          status: 'PENDING',
        });
        expect(response.body.id).toEqual(expect.any(String));
        expect(response.body.createdAt).toEqual(expect.any(String));
        expect(response.body.password).toBeUndefined();
        expect(response.body.passwordHash).toBeUndefined();
      });
  });

  it('rejects duplicate email addresses', async () => {
    const email = `duplicate-${Date.now()}@example.com`;
    const payload = { email, password: 'StrongPassword123!' };

    await request(app.getHttpServer()).post('/auth/register').send(payload).expect(201);
    await request(app.getHttpServer())
      .post('/auth/register')
      .send(payload)
      .expect(409)
      .expect({
        statusCode: 409,
        code: 'EMAIL_ALREADY_EXISTS',
        message: 'Email is already registered',
        details: [],
      });
  });

  it('returns the standard validation error format', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'not-an-email', password: 'short', extra: true })
      .expect(400)
      .expect((response) => {
        expect(response.body).toMatchObject({
          statusCode: 400,
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
        });
        expect(response.body.details).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ field: 'email', rule: 'isEmail' }),
            expect.objectContaining({ field: 'password', rule: 'minLength' }),
          ]),
        );
      });
  });

  it('validates login data', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'invalid', password: '' })
      .expect(400)
      .expect((response) => {
        expect(response.body.code).toBe('VALIDATION_ERROR');
        expect(response.body.details).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ field: 'email', rule: 'isEmail' }),
            expect.objectContaining({ field: 'password', rule: 'minLength' }),
          ]),
        );
      });
  });

  it('creates a session, resolves it, and invalidates it on logout', async () => {
        const email = `login-${Date.now()}@example.com`;
        const password = 'StrongPassword123!';
        const agent = request.agent(app.getHttpServer());
        const prisma = app.get(PrismaService);

        await request(app.getHttpServer())
          .post('/auth/register')
          .send({ email, password })
          .expect(201);
        await prisma.user.update({
          where: { email },
          data: { status: 'APPROVED' },
        });

        await agent
          .post('/auth/login')
          .send({ email, password })
          .expect(200)
          .expect((response) => {
            expect(response.headers['set-cookie']).toEqual(
              expect.arrayContaining([expect.stringContaining('sid=')]),
            );
            expect(response.body).toMatchObject({ email, status: 'APPROVED' });
            expect(response.body.password).toBeUndefined();
          });

        await agent
          .get('/auth/me')
          .expect(200)
          .expect((response) => expect(response.body.email).toBe(email));

        await agent.post('/auth/logout').expect(200, { success: true });
        await agent.get('/auth/me').expect(401);
  });

  it('rejects unknown emails and wrong passwords', async () => {
    const email = `invalid-login-${Date.now()}@example.com`;

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'WrongPassword123!' })
      .expect(401)
      .expect((response) => {
        expect(response.body).toMatchObject({
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password',
        });
      });
  });

  it('enforces session, current status, and role on protected operations', async () => {
    const email = `authorization-${Date.now()}@example.com`;
    const password = 'StrongPassword123!';
    const prisma = app.get(PrismaService);
    const agent = request.agent(app.getHttpServer());

    await agent.get('/auth/student-area').expect(401);
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email, password })
      .expect(201);
    await agent.post('/auth/login').send({ email, password }).expect(200);

    await agent.get('/auth/me').expect(200).expect((response) => {
      expect(response.body.status).toBe('PENDING');
    });
    await agent.get('/auth/student-area').expect(403);

    await prisma.user.update({
      where: { email },
      data: { status: 'APPROVED' },
    });
    await agent.get('/auth/student-area').expect(200, { allowed: true });
    await agent.get('/auth/admin-area').expect(403);

    await prisma.user.update({
      where: { email },
      data: { status: 'SUSPENDED' },
    });
    await agent.get('/auth/student-area').expect(403);

    await prisma.user.update({
      where: { email },
      data: { status: 'APPROVED', role: 'ADMIN' },
    });
    await agent.get('/auth/admin-area').expect(200, { allowed: true });
    await agent.get('/auth/student-area').expect(403);

    const targetEmail = `target-${Date.now()}@example.com`;
    const target = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: targetEmail, password })
      .expect(201);
    await agent
      .patch(`/admin/users/${target.body.id}/status`)
      .send({ status: 'APPROVED', role: 'STUDENT' })
      .expect(400);
    await agent
      .patch(`/admin/users/${target.body.id}/status`)
      .send({ status: 'APPROVED' })
      .expect(200)
      .expect((response) => expect(response.body.status).toBe('APPROVED'));
  });

  it('serves the OpenAPI document', () => {
    return request(app.getHttpServer())
      .get('/api-json')
      .expect(200)
      .expect((response) => {
        expect(response.body.paths['/auth/register']).toBeDefined();
        expect(response.body.paths['/auth/login']).toBeDefined();
      });
  });

  afterEach(async () => {
    await app.close();
  });
});
