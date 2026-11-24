import { Injectable } from "@nestjs/common";
import { BookingStatus, RoomType, UserRole, UserStatus } from "@prisma/client";
import bcrypt from "bcrypt";
import { randomBytes } from "node:crypto";
import { PrismaService } from "../prisma.service.js";

const demoRooms = [
  {
    id: "de000000-0000-4000-8000-000000000001",
    name: "Demo Study Room",
    type: RoomType.study,
    capacity: 6,
    location: "First floor",
  },
  {
    id: "de000000-0000-4000-8000-000000000002",
    name: "Demo Meeting Room",
    type: RoomType.meeting,
    capacity: 10,
    location: "Second floor",
  },
];

const demoUsers = [
  {
    id: "de100000-0000-4000-8000-000000000001",
    name: "Demo Student 1",
    email: "demo.student1@bookit.test",
  },
  {
    id: "de100000-0000-4000-8000-000000000002",
    name: "Demo Student 2",
    email: "demo.student2@bookit.test",
  },
  {
    id: "de100000-0000-4000-8000-000000000003",
    name: "Demo Student 3",
    email: "demo.student3@bookit.test",
  },
];

@Injectable()
export class DemoAnalyticsSeedService {
  constructor(private readonly prisma: PrismaService) {}

  async seedForDevelopment(): Promise<void> {
    if (process.env.NODE_ENV !== "development") return;

    await this.prisma.room.createMany({
      data: demoRooms,
      skipDuplicates: true,
    });

    const passwordHash = await bcrypt.hash(randomBytes(32).toString("hex"), 12);
    await this.prisma.user.createMany({
      data: demoUsers.map((user) => ({
        ...user,
        passwordHash,
        role: UserRole.STUDENT,
        status: UserStatus.APPROVED,
      })),
      skipDuplicates: true,
    });

    const day = 86_400_000;
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const samples = [
      {
        room: 0,
        user: 0,
        dayOffset: 2,
        hour: 9,
        status: BookingStatus.confirmed,
      },
      {
        room: 1,
        user: 1,
        dayOffset: 4,
        hour: 11,
        status: BookingStatus.confirmed,
      },
      {
        room: 0,
        user: 2,
        dayOffset: 7,
        hour: 13,
        status: BookingStatus.cancelled,
      },
      {
        room: 1,
        user: 0,
        dayOffset: 10,
        hour: 14,
        status: BookingStatus.confirmed,
      },
      {
        room: 0,
        user: 1,
        dayOffset: 16,
        hour: 10,
        status: BookingStatus.confirmed,
      },
      {
        room: 1,
        user: 2,
        dayOffset: 23,
        hour: 15,
        status: BookingStatus.confirmed,
      },
    ];

    for (const [index, sample] of samples.entries()) {
      const startsAt = new Date(
        today.getTime() - sample.dayOffset * day + sample.hour * 3_600_000,
      );
      const endsAt = new Date(startsAt.getTime() + 3_600_000);
      const createdAt = new Date(startsAt.getTime() - 3 * day);
      const cancelledAt =
        sample.status === BookingStatus.cancelled
          ? new Date(startsAt.getTime() - day)
          : null;
      const data = {
        userId: demoUsers[sample.user].id,
        roomId: demoRooms[sample.room].id,
        startsAt,
        endsAt,
        createdAt,
        status: sample.status,
        cancelledAt,
      };

      const id = `de200000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
      await this.prisma.booking.upsert({
        where: { id },
        create: {
          id,
          ...data,
        },
        update: data,
      });
    }
  }
}
