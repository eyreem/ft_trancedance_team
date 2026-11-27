import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { App } from "supertest/types.js";
import { AppModule } from "./../src/app.module.js";
import { configureApp } from "./../src/app.setup.js";
import { PrismaService } from "./../src/prisma.service.js";

describe("AppController (e2e)", () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  it("/ (GET)", () => {
    return request(app.getHttpServer())
      .get("/")
      .expect(200)
      .expect("Hello World!");
  });

  it("registers a pending student and never returns the password", async () => {
    const email = `student-${Date.now()}@example.com`;

    await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: `  ${email.toUpperCase()} `,
        password: "StrongPassword123!",
      })
      .expect(201)
      .expect((response) => {
        expect(response.body).toMatchObject({
          email,
          role: "STUDENT",
          status: "PENDING",
        });
        expect(response.body.id).toEqual(expect.any(String));
        expect(response.body.name).toBe("Test Student");
        expect(response.body.createdAt).toEqual(expect.any(String));
        expect(response.body.password).toBeUndefined();
        expect(response.body.passwordHash).toBeUndefined();
      });
    const persisted = await app.get(PrismaService).user.findUnique({
      where: { email },
      select: { name: true, acceptedTermsAt: true },
    });
    expect(persisted).toMatchObject({ name: "Test Student" });
    expect(persisted?.acceptedTermsAt).toBeInstanceOf(Date);
  });

  it("rejects duplicate email addresses", async () => {
    const email = `duplicate-${Date.now()}@example.com`;
    const payload = {
      fullName: "Test Student",
      email,
      password: "StrongPassword123!",
      acceptedTerms: true,
    };

    await request(app.getHttpServer())
      .post("/auth/register")
      .send(payload)
      .expect(201);
    await request(app.getHttpServer())
      .post("/auth/register")
      .send(payload)
      .expect(409)
      .expect({
        statusCode: 409,
        code: "EMAIL_ALREADY_EXISTS",
        message: "Email is already registered",
        details: [],
      });
  });

  it("returns the standard validation error format", async () => {
    await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: "not-an-email",
        password: "short",
        extra: true,
      })
      .expect(400)
      .expect((response) => {
        expect(response.body).toMatchObject({
          statusCode: 400,
          code: "VALIDATION_ERROR",
          message: "Validation failed",
        });
        expect(response.body.details).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ field: "email", rule: "isEmail" }),
            expect.objectContaining({ field: "password", rule: "minLength" }),
          ]),
        );
      });
  });

  it("validates login data", async () => {
    await request(app.getHttpServer())
      .post("/auth/login")
      .send({ email: "invalid", password: "" })
      .expect(400)
      .expect((response) => {
        expect(response.body.code).toBe("VALIDATION_ERROR");
        expect(response.body.details).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ field: "email", rule: "isEmail" }),
            expect.objectContaining({ field: "password", rule: "minLength" }),
          ]),
        );
      });
  });

  it("rejects passwords over bcrypt 72-byte limit", async () => {
    const password = `${"a".repeat(70)}A1!`;

    await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: `long-password-${Date.now()}@example.com`,
        password,
      })
      .expect(400)
      .expect((response) => {
        expect(response.body.details).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              field: "password",
              rule: "isByteLength",
            }),
          ]),
        );
      });
  });

  it("creates a session, resolves it, and invalidates it on logout", async () => {
    const email = `login-${Date.now()}@example.com`;
    const password = "StrongPassword123!";
    const agent = request.agent(app.getHttpServer());
    const prisma = app.get(PrismaService);

    await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email,
        password,
      })
      .expect(201);
    await prisma.user.update({
      where: { email },
      data: { status: "APPROVED" },
    });

    await agent
      .post("/auth/login")
      .send({ email, password })
      .expect(200)
      .expect((response) => {
        expect(response.headers["set-cookie"]).toEqual(
          expect.arrayContaining([expect.stringContaining("sid=")]),
        );
        expect(response.body).toMatchObject({ email, status: "APPROVED" });
        expect(response.body.password).toBeUndefined();
      });

    await agent
      .get("/auth/me")
      .expect(200)
      .expect((response) => expect(response.body.email).toBe(email));

    await agent.post("/auth/logout").expect(200, { success: true });
    await agent.get("/auth/me").expect(401);
  });

  it("returns 401 for concurrent requests using an expired session", async () => {
    const email = `expired-${Date.now()}@example.com`;
    const password = "StrongPassword123!";
    const agent = request.agent(app.getHttpServer());
    const prisma = app.get(PrismaService);

    const registered = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email,
        password,
      })
      .expect(201);
    await prisma.user.update({
      where: { id: registered.body.id },
      data: { status: "APPROVED" },
    });
    await agent.post("/auth/login").send({ email, password }).expect(200);
    await prisma.session.updateMany({
      where: { userId: registered.body.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const responses = await Promise.all([
      agent.get("/auth/me"),
      agent.get("/auth/me"),
    ]);
    expect(responses.map((response) => response.status)).toEqual([401, 401]);
  });

  it("rejects unknown emails and wrong passwords", async () => {
    const email = `invalid-login-${Date.now()}@example.com`;

    await request(app.getHttpServer())
      .post("/auth/login")
      .send({ email, password: "WrongPassword123!" })
      .expect(401)
      .expect((response) => {
        expect(response.body).toMatchObject({
          code: "INVALID_CREDENTIALS",
          message: "Invalid email or password",
        });
      });
  });

  it("enforces session, current status, and role on protected operations", async () => {
    const email = `authorization-${Date.now()}@example.com`;
    const password = "StrongPassword123!";
    const prisma = app.get(PrismaService);
    const agent = request.agent(app.getHttpServer());

    await agent.get("/auth/student-area").expect(401);
    await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email,
        password,
      })
      .expect(201);
    await agent.post("/auth/login").send({ email, password }).expect(403);

    await prisma.user.update({
      where: { email },
      data: { status: "APPROVED" },
    });
    await agent.post("/auth/login").send({ email, password }).expect(200);
    await agent.get("/auth/student-area").expect(200, { allowed: true });
    await agent.get("/auth/admin-area").expect(403);

    await prisma.user.update({
      where: { email },
      data: { status: "SUSPENDED" },
    });
    await agent.get("/auth/student-area").expect(403);

    await prisma.user.update({
      where: { email },
      data: { status: "APPROVED", role: "ADMIN" },
    });
    await agent.get("/auth/admin-area").expect(200, { allowed: true });
    await agent.get("/auth/student-area").expect(403);

    const targetEmail = `target-${Date.now()}@example.com`;
    const target = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: targetEmail,
        password,
      })
      .expect(201);
    await agent
      .patch(`/admin/users/${target.body.id}/status`)
      .send({ status: "APPROVED", role: "STUDENT" })
      .expect(400);
    await agent
      .patch(`/admin/users/${target.body.id}/status`)
      .send({ status: "APPROVED" })
      .expect(200)
      .expect((response) => expect(response.body.status).toBe("APPROVED"));
  });

  it("manages user accounts with admin permissions", async () => {
    const suffix = Date.now();
    const password = "StrongPassword123!";
    const adminEmail = `crud-admin-${suffix}@example.com`;
    const adminAgent = request.agent(app.getHttpServer());
    const studentAgent = request.agent(app.getHttpServer());
    const prisma = app.get(PrismaService);

    const admin = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: adminEmail,
        password,
      })
      .expect(201);
    await prisma.user.update({
      where: { id: admin.body.id },
      data: { status: "APPROVED", role: "ADMIN" },
    });
    await adminAgent
      .post("/auth/login")
      .send({ email: adminEmail, password })
      .expect(200);
    const student = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: `crud-student-${suffix}@example.com`,
        password,
      })
      .expect(201);
    await prisma.user.update({
      where: { id: student.body.id },
      data: { status: "APPROVED" },
    });
    await studentAgent
      .post("/auth/login")
      .send({ email: `crud-student-${suffix}@example.com`, password })
      .expect(200);

    await studentAgent.get("/admin/users").expect(403);
    const created = await adminAgent
      .post("/admin/users")
      .send({
        name: "Managed User",
        email: `managed-${suffix}@example.com`,
        password,
        role: "STUDENT",
      })
      .expect(201)
      .expect((response) => {
        expect(response.body).toMatchObject({
          email: `managed-${suffix}@example.com`,
          role: "STUDENT",
          status: "APPROVED",
        });
        expect(response.body.passwordHash).toBeUndefined();
      });

    await adminAgent
      .post("/admin/users")
      .send({
        name: "Managed User",
        email: `managed-${suffix}@example.com`,
        password,
      })
      .expect(409);
    await adminAgent
      .post("/admin/users")
      .send({
        name: "Managed User",
        email: "invalid",
        password: "short",
      })
      .expect(400);

    await adminAgent
      .get("/admin/users")
      .expect(200)
      .expect((response) => {
        expect(response.body.users).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ id: created.body.id }),
          ]),
        );
        expect(response.body.users[0].passwordHash).toBeUndefined();
      });
    await adminAgent
      .patch(`/admin/users/${created.body.id}`)
      .send({ email: `renamed-${suffix}@example.com`, role: "ADMIN" })
      .expect(200)
      .expect((response) => {
        expect(response.body).toMatchObject({
          name: "Managed User",
          email: `renamed-${suffix}@example.com`,
          role: "ADMIN",
          status: "APPROVED",
        });
      });
    await adminAgent
      .patch(`/admin/users/${created.body.id}/role`)
      .send({ role: "SUPER_ADMIN" })
      .expect(400);
    await adminAgent
      .patch(`/admin/users/${created.body.id}`)
      .send({ status: "APPROVED" })
      .expect(400);
    await adminAgent
      .patch("/admin/users/missing-user")
      .send({ role: "ADMIN" })
      .expect(404);

    await adminAgent
      .delete(`/admin/users/${created.body.id}`)
      .expect(200, { message: "User deleted successfully" });
    await adminAgent.delete(`/admin/users/${created.body.id}`).expect(404);
    await adminAgent.delete(`/admin/users/${admin.body.id}`).expect(403);
  });

  it("protects the last approved admin during role changes", async () => {
    const suffix = Date.now();
    const password = "StrongPassword123!";
    const adminEmail = `role-admin-${suffix}@example.com`;
    const studentEmail = `role-student-${suffix}@example.com`;
    const adminAgent = request.agent(app.getHttpServer());
    const studentAgent = request.agent(app.getHttpServer());
    const prisma = app.get(PrismaService);

    const admin = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: adminEmail,
        password,
      })
      .expect(201);
    await prisma.user.update({
      where: { id: admin.body.id },
      data: { status: "APPROVED", role: "ADMIN" },
    });
    const student = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: studentEmail,
        password,
      })
      .expect(201);
    await prisma.user.update({
      where: { id: student.body.id },
      data: { status: "APPROVED" },
    });
    await adminAgent
      .post("/auth/login")
      .send({ email: adminEmail, password })
      .expect(200);
    await studentAgent
      .post("/auth/login")
      .send({ email: studentEmail, password })
      .expect(200);

    await studentAgent
      .patch(`/admin/users/${student.body.id}/role`)
      .send({ role: "ADMIN" })
      .expect(403);
    await adminAgent
      .patch(`/admin/users/${student.body.id}/role`)
      .send({ role: "ADMIN" })
      .expect(200)
      .expect((response) => expect(response.body.role).toBe("ADMIN"));
    await studentAgent
      .post("/auth/login")
      .send({ email: studentEmail, password })
      .expect(200);
    await studentAgent
      .patch(`/admin/users/${admin.body.id}/role`)
      .send({ role: "STUDENT" })
      .expect(200);
    await studentAgent
      .patch(`/admin/users/${student.body.id}/role`)
      .send({ role: "STUDENT" })
      .expect(403);
    await prisma.user
      .findUnique({ where: { id: admin.body.id }, select: { role: true } })
      .then((result) => expect(result?.role).toBe("STUDENT"));
  });

  it("rejects concurrent self-demotions", async () => {
    const suffix = Date.now();
    const password = "StrongPassword123!";
    const firstEmail = `concurrent-admin-a-${suffix}@example.com`;
    const secondEmail = `concurrent-admin-b-${suffix}@example.com`;
    const firstAgent = request.agent(app.getHttpServer());
    const secondAgent = request.agent(app.getHttpServer());
    const prisma = app.get(PrismaService);

    const first = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: firstEmail,
        password,
      })
      .expect(201);
    const second = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: secondEmail,
        password,
      })
      .expect(201);
    await prisma.user.updateMany({
      where: { id: { in: [first.body.id, second.body.id] } },
      data: { status: "APPROVED", role: "ADMIN" },
    });
    await firstAgent
      .post("/auth/login")
      .send({ email: firstEmail, password })
      .expect(200);
    await secondAgent
      .post("/auth/login")
      .send({ email: secondEmail, password })
      .expect(200);

    const responses = await Promise.all([
      firstAgent
        .patch(`/admin/users/${first.body.id}/role`)
        .send({ role: "STUDENT" }),
      secondAgent
        .patch(`/admin/users/${second.body.id}/role`)
        .send({ role: "STUDENT" }),
    ]);
    expect(
      responses.map((response) => response.status).sort((a, b) => a - b),
    ).toEqual([403, 403]);
    await expect(prisma.user.count({ where: { role: "ADMIN" } })).resolves.toBe(
      2,
    );
  });

  it("allows only approved admins to approve and reject pending accounts", async () => {
    const suffix = Date.now();
    const password = "StrongPassword123!";
    const adminEmail = `approval-admin-${suffix}@example.com`;
    const targetEmail = `approval-target-${suffix}@example.com`;
    const studentEmail = `approval-student-${suffix}@example.com`;
    const adminAgent = request.agent(app.getHttpServer());
    const studentAgent = request.agent(app.getHttpServer());
    const prisma = app.get(PrismaService);

    const admin = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: adminEmail,
        password,
      })
      .expect(201);
    await prisma.user.update({
      where: { id: admin.body.id },
      data: { status: "APPROVED", role: "ADMIN" },
    });

    const target = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: targetEmail,
        password,
      })
      .expect(201);
    const student = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: studentEmail,
        password,
      })
      .expect(201);
    await prisma.user.update({
      where: { id: student.body.id },
      data: { status: "APPROVED" },
    });

    await request(app.getHttpServer())
      .patch(`/admin/users/${target.body.id}/approve`)
      .expect(401);
    await studentAgent
      .post("/auth/login")
      .send({ email: studentEmail, password })
      .expect(200);
    await adminAgent
      .post("/auth/login")
      .send({ email: adminEmail, password })
      .expect(200);

    await studentAgent
      .patch(`/admin/users/${target.body.id}/approve`)
      .expect(403);
    await adminAgent
      .patch(`/admin/users/${target.body.id}/approve`)
      .expect(200)
      .expect({
        id: target.body.id,
        status: "APPROVED",
        message: "Account approved successfully",
      });
    await adminAgent
      .patch(`/admin/users/${target.body.id}/approve`)
      .expect(409)
      .expect((response) => {
        expect(response.body.code).toBe("ACCOUNT_STATUS_CONFLICT");
      });

    const rejected = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: `rejected-${suffix}@example.com`,
        password,
      })
      .expect(201);
    await adminAgent
      .patch(`/admin/users/${rejected.body.id}/reject`)
      .expect(200)
      .expect({
        id: rejected.body.id,
        status: "REJECTED",
        message: "Account rejected successfully",
      });
    await adminAgent
      .patch(`/admin/users/${rejected.body.id}/reject`)
      .expect(409);
    await adminAgent.patch("/admin/users/not-a-real-user/approve").expect(404);
  });

  it("revokes existing sessions when suspending and restores access after reactivation", async () => {
    const suffix = Date.now();
    const password = "StrongPassword123!";
    const adminEmail = `suspension-admin-${suffix}@example.com`;
    const userEmail = `suspension-user-${suffix}@example.com`;
    const adminAgent = request.agent(app.getHttpServer());
    const userAgent = request.agent(app.getHttpServer());
    const prisma = app.get(PrismaService);

    const admin = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: adminEmail,
        password,
      })
      .expect(201);
    await prisma.user.update({
      where: { id: admin.body.id },
      data: { status: "APPROVED", role: "ADMIN" },
    });
    const user = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: userEmail,
        password,
      })
      .expect(201);
    await prisma.user.update({
      where: { id: user.body.id },
      data: { status: "APPROVED" },
    });

    await userAgent
      .post("/auth/login")
      .send({ email: userEmail, password })
      .expect(200);
    await adminAgent
      .post("/auth/login")
      .send({ email: adminEmail, password })
      .expect(200);
    await userAgent.get("/auth/student-area").expect(200);

    await adminAgent
      .patch(`/admin/users/${user.body.id}/suspend`)
      .expect(200)
      .expect({
        id: user.body.id,
        status: "SUSPENDED",
        message: "Account suspended successfully",
      });
    await userAgent.get("/auth/student-area").expect(401);
    await userAgent
      .post("/auth/login")
      .send({ email: userEmail, password })
      .expect(403);

    await adminAgent.patch(`/admin/users/${user.body.id}/suspend`).expect(409);
    await adminAgent
      .patch(`/admin/users/${user.body.id}/reactivate`)
      .expect(200)
      .expect({
        id: user.body.id,
        status: "APPROVED",
        message: "Account reactivated successfully",
      });
    await adminAgent
      .patch(`/admin/users/${user.body.id}/reactivate`)
      .expect(409);
    await userAgent
      .post("/auth/login")
      .send({ email: userEmail, password })
      .expect(200);
    await userAgent.get("/auth/student-area").expect(200);

    const pending = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: `pending-${suffix}@example.com`,
        password,
      })
      .expect(201);
    await adminAgent
      .patch(`/admin/users/${pending.body.id}/suspend`)
      .expect(409);
    await adminAgent
      .patch(`/admin/users/${pending.body.id}/reactivate`)
      .expect(409);
    await adminAgent.patch("/admin/users/missing-user/suspend").expect(404);
    await adminAgent.patch(`/admin/users/${admin.body.id}/suspend`).expect(403);
    await adminAgent
      .patch(`/admin/users/${admin.body.id}/status`)
      .send({ status: "REJECTED" })
      .expect(403);
    await prisma.user
      .findUnique({ where: { id: admin.body.id }, select: { status: true } })
      .then((result) => expect(result?.status).toBe("APPROVED"));
  });

  it("allows admins to create, list, edit, and delete users safely", async () => {
    const suffix = Date.now();
    const password = "StrongPassword123!";
    const adminEmail = `crud-admin-${suffix}@example.com`;
    const adminAgent = request.agent(app.getHttpServer());
    const studentAgent = request.agent(app.getHttpServer());
    const prisma = app.get(PrismaService);

    const admin = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: adminEmail,
        password,
      })
      .expect(201);
    await prisma.user.update({
      where: { id: admin.body.id },
      data: { status: "APPROVED", role: "ADMIN" },
    });
    await adminAgent
      .post("/auth/login")
      .send({ email: adminEmail, password })
      .expect(200);
    const student = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: `crud-student-${suffix}@example.com`,
        password,
      })
      .expect(201);
    await prisma.user.update({
      where: { id: student.body.id },
      data: { status: "APPROVED" },
    });
    await studentAgent
      .post("/auth/login")
      .send({ email: `crud-student-${suffix}@example.com`, password })
      .expect(200);

    await studentAgent.get("/admin/users").expect(403);
    const created = await adminAgent
      .post("/admin/users")
      .send({
        name: "Managed User",
        email: `managed-${suffix}@example.com`,
        password,
        role: "STUDENT",
      })
      .expect(201)
      .expect((response) => {
        expect(response.body).toMatchObject({
          email: `managed-${suffix}@example.com`,
          role: "STUDENT",
          status: "APPROVED",
        });
        expect(response.body.passwordHash).toBeUndefined();
      });

    await adminAgent
      .post("/admin/users")
      .send({
        name: "Managed User",
        email: `managed-${suffix}@example.com`,
        password,
      })
      .expect(409);
    await adminAgent
      .post("/admin/users")
      .send({
        name: "Managed User",
        email: "invalid",
        password: "short",
      })
      .expect(400);

    await adminAgent
      .get("/admin/users")
      .expect(200)
      .expect((response) => {
        expect(response.body.users).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ id: created.body.id }),
          ]),
        );
        expect(response.body.users[0].passwordHash).toBeUndefined();
      });
    await adminAgent
      .patch(`/admin/users/${created.body.id}`)
      .send({ email: `renamed-${suffix}@example.com`, role: "ADMIN" })
      .expect(200)
      .expect((response) => {
        expect(response.body).toMatchObject({
          email: `renamed-${suffix}@example.com`,
          role: "ADMIN",
          status: "APPROVED",
        });
      });
    await adminAgent
      .patch(`/admin/users/${created.body.id}/role`)
      .send({ role: "SUPER_ADMIN" })
      .expect(400);
    await adminAgent
      .patch(`/admin/users/${created.body.id}`)
      .send({ status: "APPROVED" })
      .expect(400);
    await adminAgent
      .patch("/admin/users/missing-user")
      .send({ role: "ADMIN" })
      .expect(404);

    await adminAgent
      .delete(`/admin/users/${created.body.id}`)
      .expect(200, { message: "User deleted successfully" });
    await adminAgent.delete(`/admin/users/${created.body.id}`).expect(404);
    await adminAgent.delete(`/admin/users/${admin.body.id}`).expect(403);
  });

  it("allows admins to promote users and protects the last administrator", async () => {
    const suffix = Date.now();
    const password = "StrongPassword123!";
    const adminEmail = `role-admin-${suffix}@example.com`;
    const studentEmail = `role-student-${suffix}@example.com`;
    const adminAgent = request.agent(app.getHttpServer());
    const studentAgent = request.agent(app.getHttpServer());
    const prisma = app.get(PrismaService);

    const admin = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: adminEmail,
        password,
      })
      .expect(201);
    await prisma.user.update({
      where: { id: admin.body.id },
      data: { status: "APPROVED", role: "ADMIN" },
    });
    const student = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: studentEmail,
        password,
      })
      .expect(201);
    await prisma.user.update({
      where: { id: student.body.id },
      data: { status: "APPROVED" },
    });
    await adminAgent
      .post("/auth/login")
      .send({ email: adminEmail, password })
      .expect(200);
    await studentAgent
      .post("/auth/login")
      .send({ email: studentEmail, password })
      .expect(200);

    await studentAgent
      .patch(`/admin/users/${student.body.id}/role`)
      .send({ role: "ADMIN" })
      .expect(403);
    await adminAgent
      .patch(`/admin/users/${student.body.id}/role`)
      .send({ role: "ADMIN" })
      .expect(200)
      .expect((response) => expect(response.body.role).toBe("ADMIN"));
    await studentAgent
      .post("/auth/login")
      .send({ email: studentEmail, password })
      .expect(200);
    await studentAgent
      .patch(`/admin/users/${admin.body.id}/role`)
      .send({ role: "STUDENT" })
      .expect(200);
    await studentAgent
      .patch(`/admin/users/${student.body.id}/role`)
      .send({ role: "STUDENT" })
      .expect(403);
    await prisma.user
      .findUnique({ where: { id: admin.body.id }, select: { role: true } })
      .then((result) => expect(result?.role).toBe("STUDENT"));
  });

  it("rejects concurrent self-demotions without removing either administrator", async () => {
    const suffix = Date.now();
    const password = "StrongPassword123!";
    const firstEmail = `concurrent-admin-a-${suffix}@example.com`;
    const secondEmail = `concurrent-admin-b-${suffix}@example.com`;
    const firstAgent = request.agent(app.getHttpServer());
    const secondAgent = request.agent(app.getHttpServer());
    const prisma = app.get(PrismaService);

    const first = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: firstEmail,
        password,
      })
      .expect(201);
    const second = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "Test Student",
        acceptedTerms: true,
        email: secondEmail,
        password,
      })
      .expect(201);
    await prisma.user.updateMany({
      where: { id: { in: [first.body.id, second.body.id] } },
      data: { status: "APPROVED", role: "ADMIN" },
    });
    await firstAgent
      .post("/auth/login")
      .send({ email: firstEmail, password })
      .expect(200);
    await secondAgent
      .post("/auth/login")
      .send({ email: secondEmail, password })
      .expect(200);

    const responses = await Promise.all([
      firstAgent
        .patch(`/admin/users/${first.body.id}/role`)
        .send({ role: "STUDENT" }),
      secondAgent
        .patch(`/admin/users/${second.body.id}/role`)
        .send({ role: "STUDENT" }),
    ]);
    expect(
      responses.map((response) => response.status).sort((a, b) => a - b),
    ).toEqual([403, 403]);
    await expect(prisma.user.count({ where: { role: "ADMIN" } })).resolves.toBe(
      2,
    );
  });

  it("serves the OpenAPI document", () => {
    return request(app.getHttpServer())
      .get("/api/docs-json")
      .expect(200)
      .expect((response) => {
        expect(response.body.paths["/auth/register"]).toBeDefined();
        expect(response.body.paths["/auth/login"]).toBeDefined();
        expect(response.body.paths["/admin/users/{id}/approve"]).toBeDefined();
        expect(response.body.paths["/admin/users/{id}/reject"]).toBeDefined();
        expect(response.body.paths["/admin/users/{id}/suspend"]).toBeDefined();
        expect(
          response.body.paths["/admin/users/{id}/reactivate"],
        ).toBeDefined();
        expect(response.body.paths["/admin/users"]).toBeDefined();
        expect(response.body.paths["/admin/users/{id}"]).toBeDefined();
        expect(response.body.paths["/admin/users/{id}/role"]).toBeDefined();
      });
  });

  afterEach(async () => {
    await app.close();
  });
});
