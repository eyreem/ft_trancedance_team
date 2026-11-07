import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';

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
