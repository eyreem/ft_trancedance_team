import { Injectable } from "@nestjs/common";
import bcrypt from "bcrypt";
import { PrismaService } from "../prisma.service.js";

@Injectable()
export class InitialAdminService {
  constructor(private readonly prisma: PrismaService) {}

  async createInitialAdminFromEnvironment(): Promise<void> {
    const emailValue = process.env.INITIAL_ADMIN_EMAIL?.trim();
    const password = process.env.INITIAL_ADMIN_PASSWORD;
    const result = await this.prisma.$transaction(async (transaction) => {
      await transaction.$executeRaw`
        SELECT pg_advisory_xact_lock(hashtext('admin-access-change'));
      `;
      const approvedAdmins = await transaction.user.count({
        where: { role: "ADMIN", status: "APPROVED" },
      });
      if (approvedAdmins > 0) return "exists" as const;

      if (!emailValue || !password) {
        throw new Error(
          "No approved administrator exists. Set INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD in the root .env file before starting the backend.",
        );
      }

      const email = emailValue.toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254) {
        throw new Error("INITIAL_ADMIN_EMAIL must be a valid email address.");
      }
      const passwordBytes = Buffer.byteLength(password, "utf8");
      if (passwordBytes < 8 || passwordBytes > 72) {
        throw new Error(
          "INITIAL_ADMIN_PASSWORD must be 8 to 72 UTF-8 bytes.",
        );
      }

      const existingAccount = await transaction.user.findUnique({
        where: { email },
        select: { id: true },
      });
      if (existingAccount) {
        throw new Error(
          "The initial admin email is already used by another account.",
        );
      }

      const passwordHash = await bcrypt.hash(password, 12);
      await transaction.user.create({
        data: {
          name: "Meryem Mahamou",
          email,
          passwordHash,
          role: "ADMIN",
          status: "APPROVED",
          isPrimaryAdmin: true,
        },
      });
      return "created" as const;
    });

    if (result === "created") {
      console.log("Created the initial approved administrator.");
    }
  }
}
